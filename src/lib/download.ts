/** Saves a file through the browser's normal download. */
export type DownloadResult = 'started' | 'failed';
export async function downloadFile(name: string, data: string | Blob, mime: string): Promise<DownloadResult> {
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
    return 'started';
  } catch { return 'failed'; }
}
