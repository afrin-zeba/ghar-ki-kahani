/** Straight to private storage: a recording is too large to pass through the website. */
export const upload = (url: string, audio: Blob, progress: (percent: number) => void, expired: () => void) => new Promise<void>((done, fail) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url);
  // Some phones give a voice note no type. The storage takes audio only.
  x.setRequestHeader("content-type", audio.type.startsWith("audio/") ? audio.type.split(";")[0] : "audio/ogg");
  x.setRequestHeader("cache-control", "max-age=0"); // so a deleted recording is not served from a cache
  x.upload.onprogress = (e) => progress(Math.round((e.loaded / e.total) * 100));
  x.onload = () => {
    if (x.status < 300 || /Duplicate|already exists/.test(x.responseText)) return done(); // it had arrived the first time
    expired();
    fail(new Error(String(x.status)));
  };
  x.onerror = () => fail(new Error("offline"));
  x.send(audio);
});
