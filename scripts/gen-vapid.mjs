// Membuat pasangan kunci VAPID untuk notifikasi push.
import webpush from "web-push";

const k = webpush.generateVAPIDKeys();
console.log("\nSalin ke Environment Variables di Vercel:\n");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${k.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${k.privateKey}\n`);
