import { getPdfPreviewPages } from "@/lib/studio-utils";
import type { SourcePage } from "@/lib/studio-types";

export async function extractPdfPages(file: File): Promise<{ pageCount: number; pages: SourcePage[] }> {
  const [pdfjs, workerUrl] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl.default;

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const document = await loadingTask.promise;
  const pageCount = document.numPages;
  const pageNumbers = getPdfPreviewPages(document.numPages);
  const pages: SourcePage[] = [];

  for (const pageNumber of pageNumbers) {
    const page = await document.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const text = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean)
      .join(" ");
    const viewport = page.getViewport({ scale: 0.32 });
    const canvas = window.document.createElement("canvas");
    const canvasContext = canvas.getContext("2d");

    if (!canvasContext) throw new Error("Pratinjau halaman PDF tidak dapat dibuat.");

    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, canvasContext, viewport }).promise;
    pages.push({
      page: pageNumber,
      text,
      previewDataUrl: canvas.toDataURL("image/jpeg", 0.72),
    });
  }

  await loadingTask.destroy();
  return { pageCount, pages };
}