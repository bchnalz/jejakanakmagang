import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, insert, newId } from "@/lib/db";
import { folderPath, uploadFile } from "@/lib/drive";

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
      if (!file.type.startsWith("image/")) continue;
      if (file.size > 1024 * 1024) throw new HttpError(400, `${file.name} terlalu besar (maks. 1 MB)`);
      const driveId = await uploadFile(parent, file.name, file.type, Buffer.from(await file.arrayBuffer()));
      added.push(
        await insert("stiker", {
          id: newId(),
          nama: file.name.replace(/\.[^.]+$/, ""),
          drive_file_id: driveId,
          urutan: String(++urutan),
          aktif: "ya",
        }),
      );
    }
    return NextResponse.json({ ok: true, stiker: added });
  });
}
