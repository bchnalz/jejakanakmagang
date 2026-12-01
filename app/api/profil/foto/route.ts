import { NextResponse } from "next/server";
import { apiUser, getMe, handle, HttpError } from "@/lib/auth";
import { newId, update } from "@/lib/db";
import { folderPath, trashFile, uploadFile } from "@/lib/drive";
import { readImage } from "@/lib/upload";

const MAX_BYTES = 2 * 1024 * 1024;

/** Upload a new profile photo for yourself. The old uploaded one is moved to the Drive trash. */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await apiUser();
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError(400, "File foto tidak ada");
    const img = await readImage(file, MAX_BYTES, "Foto profil");
    const parent = await folderPath(["Foto profil"]);
    const driveId = await uploadFile(parent, `${me.id}_${newId()}.${img.ext}`, img.type, img.data);
    // The ?v= part changes with every upload, so browsers never show a cached old photo.
    const foto_url = `/api/avatar/${me.id}?v=${newId()}`;
    await update("users", me.id, { foto_url, foto_drive_id: driveId });
    if (me.foto_drive_id) await trashFile(me.foto_drive_id);
    return NextResponse.json({ ok: true, foto_url });
  });
}

/** Remove the uploaded photo and go back to the Google account picture. */
export async function DELETE() {
  return handle(async () => {
    const me = await apiUser();
    const session = (await getMe())!.session;
    await update("users", me.id, { foto_url: session.picture ?? "", foto_drive_id: "" });
    if (me.foto_drive_id) await trashFile(me.foto_drive_id);
    return NextResponse.json({ ok: true });
  });
}
