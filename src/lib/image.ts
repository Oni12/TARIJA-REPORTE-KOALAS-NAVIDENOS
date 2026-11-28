export function fileToBase64(
  file: File,
): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      resolve({ base64: dataUrl.split(",")[1], dataUrl });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function isCameraCapture(file: File | null): boolean {
  if (!file) return false;
  return file.name.startsWith("cam-");
}