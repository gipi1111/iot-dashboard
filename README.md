# IoT Smart Monitor Dashboard

Real-time dashboard untuk sistem IoT: ATmega328P (DHT22 + LM35) → ESP32 → MQTT → Fly.io Bridge → Firebase Firestore → Vercel.

## Stack
- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Firebase (Client + Admin SDK)
- Recharts
- Vercel Deploy

## Setup Local

```bash
npm install
cp .env.example .env.local
# Isi .env.local dengan config Firebase
npm run dev
```

## Environment Variables (Vercel)

| Variable | Sumber |
|----------|--------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase Console > Project Settings > Web App |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Console > Project Settings > Web App |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase Console > Project Settings > Web App |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Console > Project Settings > Web App |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase Console > Project Settings > Web App |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase Console > Project Settings > Web App |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase Console > Project Settings > Service Accounts > Generate New Private Key → Escape JSON |

## Deploy Vercel

1. Push ke GitHub
2. Import di Vercel
3. Tambah 7 Environment Variables di atas
4. Deploy

## Arsitektur Data

```
ATmega328P (DHT22 D9, LM35 A3, OLED A4/A5)
    ↓ UART JSON @9600 (SoftSerial D8/D7)
ESP32 (UART2 GPIO16/17) → WiFi GIPUL
    ↓ MQTT broker.hivemq.com:1883 topic: ses/sensor
Fly.io (Python bridge) → Firebase Firestore (sensor_log)
    ↓ Real-time onSnapshot
Vercel Dashboard (Next.js + Recharts)
```