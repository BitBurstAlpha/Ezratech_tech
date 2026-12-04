import { renderToBuffer } from "@react-pdf/renderer";
import { CertificateDocument } from "@/components/student/learning-plan/certificate-document";
import { ownCertificate } from "@/lib/certificates/session";

export async function GET(request: Request, { params }: RouteContext<"/student/courses/[courseId]/certificate/pdf">) {
  const record = await ownCertificate((await params).courseId);
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (!record) return new Response(null, { status: 404, headers });
  const pdf = await renderToBuffer(CertificateDocument({record}));
  const filename = ("EzraTech-Certificate-" + record.title + "-" + record.name)
    .normalize("NFKD").replace(/[^\w-]+/g, "-").slice(0,170).replace(/-+$/, "") + ".pdf";
  const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
  headers.set("Content-Type", "application/pdf");
  headers.set("Content-Disposition", disposition + '; filename="' + filename + '"');
  return new Response(new Uint8Array(pdf), { headers });
}
