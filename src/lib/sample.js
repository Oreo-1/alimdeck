// Placeholder messages for the Files page, until it talks to PocketBase.

const minutesAgo = (n) => new Date(Date.now() - n * 60_000);

export const sampleMessages = [
  { id: 'm1', device: 'mobile', text: 'Photos from today', files: [{ name: 'IMG_2041.jpg', size: 3_400_000 }, { name: 'IMG_2042.jpg', size: 2_900_000 }], created: minutesAgo(94) },
  { id: 'm2', device: 'desktop', text: 'Got them. Sending the notes back.', files: [], created: minutesAgo(91) },
  { id: 'm3', device: 'desktop', text: '', files: [{ name: 'server-notes.pdf', size: 812_000 }], created: minutesAgo(90) },
  { id: 'm4', device: 'mobile', text: 'Remember to check the backup job tonight.\nLast run was on Sunday.', files: [], created: minutesAgo(12) },
];
