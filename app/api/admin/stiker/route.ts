import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, insert, newId } from "@/lib/db";
import { folderPath, uploadFile } from "@/lib/drive";
import { readImage } from "@/lib/upload";

export async function POST(req: Request) {
  return handle(async () => {
    await apiUser(["admin"]);
    const form = await req.formData();
    const files = form.getAll("file").filter((f): f is File => f instanceof File);
    if (!files.length) throw new HttpError(400, "Pilih minimal satu gambar stiker");
    const parent = await folderPath(["Stiker"]);
    let urutan = (await all("stiker", true)).length;
    const added = [];
    for (const file of files) {
      const img = await readImage(file, 1024 * 1024, file.name);
      const nama = file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "stiker";
      const driveId = await uploadFile(parent, `${nama}.${img.ext}`, img.type, img.data);
      added.push(
        await insert("stiker", {
          id: newId(),
          nama,
          drive_file_id: driveId,
          urutan: String(++urutan),
          aktif: "ya",
        }),
      );
    }
    return NextResponse.json({ ok: true, stiker: added });
  });
}
