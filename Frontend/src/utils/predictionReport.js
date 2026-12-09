import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const wrapText = (text, font, fontSize, maxWidth) => {
  const words = String(text ?? "").split(/\s+/);
  const lines = [];
  let line = "";

  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });

  if (line) lines.push(line);
  return lines;
};

export const downloadPredictionReport = async ({
  filename,
  disease,
  fields,
  result,
}) => {
  const logoResponse = await fetch("/LifelinkAI_logo.jpg");
  if (!logoResponse.ok) {
    throw new Error("Could not load the LifelinkAI report logo.");
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${disease} Prediction Report - LifelinkAI`);
  pdfDoc.setAuthor("LifelinkAI");

  const logo = await pdfDoc.embedJpg(await logoResponse.arrayBuffer());
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const logoDimensions = logo.scaleToFit(64, 64);

  page.drawImage(logo, {
    x: 48,
    y: height - 90,
    width: logoDimensions.width,
    height: logoDimensions.height,
  });
  page.drawText("LifelinkAI", {
    x: 126,
    y: height - 52,
    size: 23,
    font: boldFont,
    color: rgb(0.06, 0.27, 0.42),
  });
  page.drawText("Smart Disease Prediction and Health Monitoring System", {
    x: 126,
    y: height - 72,
    size: 9,
    font: regularFont,
    color: rgb(0.25, 0.38, 0.46),
  });

  page.drawLine({
    start: { x: 48, y: height - 108 },
    end: { x: width - 48, y: height - 108 },
    thickness: 2,
    color: rgb(0.05, 0.56, 0.56),
  });

  page.drawText(`${disease} Prediction Report`, {
    x: 48,
    y: height - 145,
    size: 18,
    font: boldFont,
    color: rgb(0.08, 0.15, 0.24),
  });
  page.drawText(`Generated: ${new Date().toLocaleDateString()}`, {
    x: 48,
    y: height - 164,
    size: 9,
    font: regularFont,
    color: rgb(0.38, 0.42, 0.46),
  });

  let y = height - 208;
  fields.forEach(({ label, value }) => {
    const valueLines = wrapText(value || "Not provided", regularFont, 10, 300);
    page.drawText(label, {
      x: 52,
      y,
      size: 10,
      font: boldFont,
      color: rgb(0.12, 0.2, 0.29),
    });
    valueLines.forEach((line, index) => {
      page.drawText(line, {
        x: 245,
        y: y - index * 14,
        size: 10,
        font: regularFont,
        color: rgb(0.12, 0.2, 0.29),
      });
    });
    y -= Math.max(26, valueLines.length * 14 + 10);
  });

  y -= 4;
  page.drawRectangle({
    x: 48,
    y: y - 42,
    width: width - 96,
    height: 54,
    color: rgb(0.91, 0.97, 0.96),
  });
  const resultLines = wrapText(result, boldFont, 11, width - 120);
  resultLines.forEach((line, index) => {
    page.drawText(line, {
      x: 60,
      y: y - 12 - index * 15,
      size: 11,
      font: boldFont,
      color: rgb(0.05, 0.37, 0.34),
    });
  });

  page.drawText(
    "This report is for informational purposes only and is not a medical diagnosis. Please consult a qualified healthcare professional.",
    {
      x: 48,
      y: 58,
      size: 8,
      font: regularFont,
      color: rgb(0.38, 0.42, 0.46),
      maxWidth: width - 96,
    }
  );

  const pdfBytes = await pdfDoc.save();
  const url = URL.createObjectURL(
    new Blob([pdfBytes], { type: "application/pdf" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
