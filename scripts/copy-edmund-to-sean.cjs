const fs = require("node:fs");
const path = require("node:path");
const { initializeApp, getApps, getApp } = require("firebase/app");
const { getAuth, signInWithEmailAndPassword, signOut } = require("firebase/auth");
const { getFirestore, doc, getDoc, setDoc } = require("firebase/firestore");

function loadEnvFile(fileName) {
  const filePath = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(filePath)) return;

  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

const required = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing Firebase configuration: ${missing.join(", ")}`);
  process.exit(1);
}

const email =
  process.env.NEXT_PUBLIC_ADMIN_EMAIL || "edmund.chong1909@gmail.com";
const password = process.env.FIREBASE_ADMIN_PASSWORD;
if (!password) {
  console.error(
    "Missing FIREBASE_ADMIN_PASSWORD. Set it in .env.local or your terminal.",
  );
  process.exit(1);
}

const app =
  getApps()[0] ||
  initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

async function copyContent() {
  const auth = getAuth(app);
  const db = getFirestore(app);

  await signInWithEmailAndPassword(auth, email, password);

  const sourceRef = doc(db, "edmund", "content");
  const destinationRef = doc(db, "sean", "content");
  const sourceSnapshot = await getDoc(sourceRef);

  if (!sourceSnapshot.exists()) {
    console.error("Source document edmund/content does not exist.");
    await signOut(auth);
    process.exit(1);
  }

  const sourceData = sourceSnapshot.data();
  if (!Object.keys(sourceData).length) {
    console.error("Source document edmund/content is empty.");
    await signOut(auth);
    process.exit(1);
  }

  const destinationSnapshot = await getDoc(destinationRef);
  const overwrite = process.argv.includes("--overwrite");

  if (destinationSnapshot.exists() && !overwrite) {
    console.error(
      "Destination document sean/content already exists. Use --overwrite to replace it.",
    );
    await signOut(auth);
    process.exit(1);
  }

  await setDoc(destinationRef, sourceData);
  console.log(
    `Copied edmund/content to sean/content (${Object.keys(sourceData).length} top-level fields).`,
  );

  await signOut(auth);
}

copyContent().catch(async (error) => {
  console.error(error.message || error);
  process.exit(1);
});
