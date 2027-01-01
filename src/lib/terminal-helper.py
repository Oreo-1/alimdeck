# Runs on the server: opens a terminal device, starts the login shell in it and passes data
# between it and the app. terminal-protocol.js describes the lines both sides send.
# Standard library only, Python 3.6 or newer.
import base64, errno, fcntl, os, pty, pwd, select, signal, struct, sys, termios

MAX_UNSEEN = 256 * 1024  # output bytes sent but not yet shown; more than this pauses the program
CHUNK = 64 * 1024
IUTF8 = 0o40000  # lets backspace erase a whole UTF-8 character; missing from termios


def set_size(fd, cols, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))


def set_name(name):
    """Tools such as fastfetch show the name of the process that started the shell as the terminal."""
    try:
        with open("/proc/self/comm", "wb") as file:
            # The system keeps 15 bytes. Cut here, so that no character is split.
            file.write(os.fsencode(name)[:15].decode("utf-8", "ignore").encode("utf-8"))
    except OSError:
        pass


def start_shell(cols, rows):
    user = pwd.getpwuid(os.getuid())
    shell = user.pw_shell or "/bin/sh"
    pid, fd = pty.fork()
    if pid:
        return pid, fd
    # Python ignores these, and programs in the terminal would inherit that.
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    signal.signal(signal.SIGXFSZ, signal.SIG_DFL)
    set_size(0, cols, rows)
    mode = termios.tcgetattr(0)
    mode[0] |= IUTF8
    termios.tcsetattr(0, termios.TCSANOW, mode)
    os.environ.update(TERM="xterm-256color", COLORTERM="truecolor", SSH_TTY=os.ttyname(0))
    try:
        os.chdir(user.pw_dir)
    except OSError:
        pass
    # The leading "-" makes it a login shell.
    try:
        os.execv(shell, ["-" + os.path.basename(shell)])
    except OSError as error:
        os.write(2, ("Could not start %s: %s\r\n" % (shell, error.strerror)).encode())
        os._exit(127)


def send(line):
    data = line + b"\n"
    while data:
        data = data[os.write(1, data):]


def read_output(fd):
    """Everything available now, up to CHUNK. None once the terminal is closed."""
    parts = []
    size = 0
    while size < CHUNK:
        try:
            part = os.read(fd, CHUNK - size)
        except OSError as error:
            if error.errno == errno.EAGAIN:
                break
            part = b""  # EIO: no program has the terminal open any more
        if not part:
            return b"".join(parts) or None
        parts.append(part)
        size += len(part)
    return b"".join(parts)


def main(cols, rows, name):
    wake_read, wake_write = os.pipe()
    os.set_blocking(wake_write, False)
    signal.set_wakeup_fd(wake_write)
    signal.signal(signal.SIGCHLD, lambda *args: None)

    set_name(name)
    pid, fd = start_shell(cols, rows)
    os.set_blocking(fd, False)
    send(b"@ready")

    commands = b""
    typed = b""  # input the program has not read yet
    unseen = 0
    is_open = True

    while True:
        readers = [0, wake_read] + ([fd] if is_open and unseen < MAX_UNSEEN else [])
        readable, writable, _ = select.select(readers, [fd] if typed and is_open else [], [])

        if 0 in readable:
            data = os.read(0, CHUNK)
            if not data:
                # The app is gone. Closing the terminal hangs up on the shell and its programs.
                os.close(fd)
                return
            commands += data
            *lines, commands = commands.split(b"\n")
            for line in lines:
                kind, _, value = line.partition(b" ")
                if kind == b"i":
                    typed += base64.b64decode(value)
                elif kind == b"s":
                    set_size(fd, *map(int, value.split()))
                elif kind == b"a":
                    unseen -= int(value)

        if fd in writable:
            try:
                typed = typed[os.write(fd, typed[:CHUNK]):]
            except OSError as error:
                if error.errno != errno.EAGAIN:
                    typed = b""

        if fd in readable:
            output = read_output(fd)
            if output is None:
                is_open = False
            else:
                unseen += len(output)
                send(base64.b64encode(output))

        if wake_read in readable:
            os.read(wake_read, CHUNK)
            done, status = os.waitpid(pid, os.WNOHANG)
            if done:
                output = read_output(fd) if is_open else None
                while output:
                    send(base64.b64encode(output))
                    output = read_output(fd)
                code = 128 + os.WTERMSIG(status) if os.WIFSIGNALED(status) else os.WEXITSTATUS(status)
                send(b"@exit %d" % code)
                return


if __name__ == "__main__":
    try:
        main(int(sys.argv[1]), int(sys.argv[2]), sys.argv[3])
    except BrokenPipeError:
        pass  # the connection is gone
