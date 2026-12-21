# CraftGuard — Minecraft Java Edition Bot Manager

A beginner-friendly Minecraft Java Edition (offline-mode / cracked / TLauncher-compatible) bot management dashboard built with **Node.js**, **Mineflayer**, **Express**, and **React**.

## Key Safety Features
- **No artificial anti-AFK activity**: Never moves, jumps, swings, or sends chat to bypass hosting inactivity limits.
- **Never wakes stopped servers**: Never restarts or automates Aternos or any hosting dashboard.
- **Exponential backoff & cooldown**: Limits reconnect attempts and waits longer between each retry.
- **Real Ping & TPS monitoring**: Measures actual ping and world-age TPS packets (no fake values).
- **High Load Protection**: Disconnects cleanly when ping/TPS breach configured thresholds and waits for recovery.
- **Duplicate connection lock**: Guarantees only one bot session can run at a time.
- **Log redaction**: Automatically redacts password/token patterns from console logs.
- **Graceful shutdown**: Cleanly disconnects on `SIGINT` and `SIGTERM`.

## Run on Replit
1. Import or upload this project to Replit.
2. Press **Run** (`.replit` runs `npm run build` and `npm start` on port `3000`).
3. Open **Settings**, enter your offline-mode Minecraft server IP, port, and username, and click **Save Settings**.
4. Return to **Overview**, click **Check Server** first, then press **Start Bot**.

## सरल हिंदी गाइड (Simple Hindi Guide)
1. **Settings** टैब में जाकर अपने Minecraft Java सर्वर का **IP/Domain**, **Port** (25565), **Bot Username**, और **Version** भरकर **Save Settings** दबाएँ।
2. Replit में बस हरा **Run** बटन दबाएँ। पोर्ट `3000` पर डैशबोर्ड खुल जाएगा।
3. **Overview** पर पहले **Check Server** दबाएँ ताकि बिना जॉइन किए पता चले कि सर्वर ऑनलाइन है या नहीं।
4. आपका सर्वर **offline-mode** (`online-mode=false`) होना चाहिए। फिर **Start Bot** दबाएँ।
5. **Aternos नियम**: यह ऐप Aternos के inactivity सिस्टम को बायपास नहीं करता और बंद सर्वर को अपने आप चालू नहीं करता।
