/** Hand the browser a resume as a resume.json file, without the server. */
export const downloadJson = (text: string) => {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' })
  );
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: 'resume.json',
  });
  a.click();
  URL.revokeObjectURL(url);
};
