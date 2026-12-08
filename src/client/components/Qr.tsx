import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** QR in the current text colour, transparent background. */
export function Qr({ value, size = 132 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#010101", light: "#0000" } }).then(
      (s) => setSvg(s.replaceAll("#010101", "currentColor")),
    );
  }, [value]);
  return (
    <div
      className="rounded-lg bg-secondary p-3 text-foreground"
      style={{ width: size + 24, height: size + 24 }}
      role="img"
      aria-label="QR code for this drop"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
