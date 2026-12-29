# EkBharat Armoury Scanner

Tiny static site (no build, no framework) for Vercel. On a phone it
1. **scans** a weapon's Code 128 barcode and hands the Asset ID to INDA, whose desktop app opens that weapon's record;
2. **generates / prints** Code 128 labels for Asset IDs (same format INDA prints).

## How it reaches INDA (offline rules stay intact)
Over **Bluetooth LE**, no network and no cable. While a user is signed in, the INDA desktop app advertises one write-only Bluetooth
service (`8f6f1b00-4e0a-4d1e-9c3b-3a7d5e1c0001`); Windows requires a paired (encrypted) link before it accepts a write. The phone page writes the scanned
Asset ID to it (Web Bluetooth) and the desktop app opens that weapon for the signed-in user. INDA's API is untouched (loopback only) and nothing
is sent to the internet; the page only loads from Vercel.

Needs Chrome on Android (Web Bluetooth + BarcodeDetector). Other browsers can still generate labels.

## Deploy
`vercel --prod` from this folder (static, no settings). Third-party code: `vendor/JsBarcode.code128.min.js` (JsBarcode 3.11.6, MIT).
