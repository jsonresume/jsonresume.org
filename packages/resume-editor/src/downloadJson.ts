/** Hand the browser a file it saves under `name`. */
export const downloadBlob = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: name,
  });
  a.click();
  URL.revokeObjectURL(url);
};

/** Hand the browser a resume as a resume.json file, without the server. */
export const downloadJson = (text: string) =>
  downloadBlob(new Blob([text], { type: 'application/json' }), 'resume.json');
