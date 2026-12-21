import { useState } from 'react';

type GuideLang = 'hi' | 'en';

export function GuideView() {
  const [lang, setLang] = useState<GuideLang>('hi');

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === 'hi' ? 'शुरुआती लोगों के लिए आसान गाइड' : 'Beginner Setup and Test Guide'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {lang === 'hi'
                ? 'बिना कोडिंग जाने अपने Minecraft Java बोट को सेटअप, रन और टेस्ट करें।'
                : 'Configure, run, and test your Minecraft Java Edition bot without writing code.'}
            </p>
          </div>
          <div className="inline-flex self-start rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`h-9 cursor-pointer rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'hi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिंदी
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`h-9 cursor-pointer rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </section>

      {lang === 'hi' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">1. सर्वर सेटिंग भरें (Configure)</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>ऊपर या नीचे दिए गए <strong>Settings</strong> टैब में जाएँ।</li>
              <li><strong>Server IP or Domain</strong> में अपने Minecraft Java सर्वर का पता डालें (जैसे <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">play.myserver.com</code>)। आगे <code className="font-mono text-xs">http://</code> न लगाएँ।</li>
              <li><strong>Server Port</strong> डालें (आमतौर पर <code className="font-mono text-xs">25565</code>)।</li>
              <li><strong>Bot Username</strong> चुनें (3–16 अक्षर, सिर्फ़ अंग्रेज़ी अक्षर, नंबर या <code className="font-mono text-xs">_</code>)।</li>
              <li><strong>Minecraft Java Version</strong> को <code className="font-mono text-xs">Auto-detect</code> रखें या अपने सर्वर का सही वर्ज़न चुनें।</li>
              <li><strong>Save Settings</strong> दबाएँ।</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">2. Replit पर कैसे चलाएँ (Run)</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>प्रोजेक्ट की सभी फ़ाइलें Replit में पहले से <code className="font-mono text-xs">.replit</code> और <code className="font-mono text-xs">replit.nix</code> के साथ कॉन्फ़िगर हैं।</li>
              <li>Replit में बस हरा <strong>Run</strong> बटन दबाएँ।</li>
              <li>ऐप अपने आप पोर्ट <code className="font-mono text-xs">3000</code> पर डैशबोर्ड खोल देगा।</li>
              <li>इसे अपने फ़ोन या कंप्यूटर के ब्राउज़र से आसानी से इस्तेमाल किया जा सकता है।</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">3. टेस्ट कैसे करें (Test)</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li><strong>Overview</strong> पेज पर पहले <strong>Check Server</strong> बटन दबाएँ। इससे बिना बोट जोड़े पता चल जाएगा कि सर्वर ऑनलाइन है या नहीं।</li>
              <li>सुनिश्चित करें कि आपका सर्वर <strong>offline-mode</strong> (cracked/TLauncher-compatible) पर है (<code className="font-mono text-xs">online-mode=false</code>)।</li>
              <li><strong>Start Bot</strong> दबाएँ और <strong>Bot Status</strong>, <strong>Server Ping</strong>, और <strong>Server TPS</strong> देखें।</li>
              <li>अगर कोई दिक्कत आए तो <strong>Logs</strong> टैब खोलकर साफ़ कारण पढ़ें।</li>
              <li>बोट बंद करने के लिए <strong>Stop Bot</strong> दबाएँ; यह साफ़ तरीके से डिस्कनेक्ट कर देगा।</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">4. ज़रूरी नियम और सुरक्षा</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>यह ऐप <strong>Aternos</strong> की inactivity पाबंदियों को बायपास नहीं करता और न ही उसकी वेबसाइट को ऑटोमेट करता है।</li>
              <li>बोट कोई नकली movement, jump या anti-AFK गतिविधि नहीं करता।</li>
              <li>अगर सर्वर बंद है, तो बोट उसे बार-बार चालू करने की कोशिश नहीं करेगा।</li>
              <li>कोई भी पासवर्ड या लॉगिन टोकन स्टोर या लॉग में नहीं दिखाया जाता।</li>
              <li><strong>Server Permits Automation</strong> स्विच को केवल तभी ON करें जब आपका सर्वर बोट की अनुमति दे।</li>
            </ul>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">1. Configure your server</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>Open the <strong>Settings</strong> tab.</li>
              <li>Enter your Minecraft Java server hostname or IP in <strong>Server IP or Domain</strong> without <code className="font-mono text-xs">http://</code>.</li>
              <li>Enter the <strong>Server Port</strong> (default is <code className="font-mono text-xs">25565</code>).</li>
              <li>Choose a <strong>Bot Username</strong> (3–16 characters: letters, numbers, and underscores).</li>
              <li>Leave <strong>Minecraft Java Version</strong> on Auto-detect, or choose your exact server version.</li>
              <li>Press <strong>Save Settings</strong>.</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">2. Run on Replit</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>Both <code className="font-mono text-xs">.replit</code> and <code className="font-mono text-xs">replit.nix</code> are already configured for Node.js 22.</li>
              <li>Click the green <strong>Run</strong> button in Replit.</li>
              <li>The dashboard automatically starts on port <code className="font-mono text-xs">3000</code> and works cleanly on mobile and desktop browsers.</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">3. Test safely</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>Click <strong>Check Server</strong> on the Overview screen first. This checks online status, latency, and player count without joining as a player.</li>
              <li>Confirm your test server has <code className="font-mono text-xs">online-mode=false</code>.</li>
              <li>Press <strong>Start Bot</strong> and watch Bot Status, Ping, TPS, and live Logs.</li>
              <li>Use <strong>Stop Bot</strong> to disconnect gracefully and trigger the configured cooldown timer.</li>
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">4. Safety and hosting policy</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>Never bypasses Aternos inactivity restrictions or automates its website.</li>
              <li>Never generates artificial player movement, jumping, or anti-AFK activity.</li>
              <li>Never restarts or wakes a stopped hosting server.</li>
              <li>Stores no passwords or authentication tokens and redacts sensitive patterns from logs.</li>
              <li>Keep <strong>Server Permits Automation</strong> OFF unless your server explicitly allows automated connections.</li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
