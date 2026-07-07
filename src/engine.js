/* =========================================================================
   ServiceMind Intent Engine
   TF-IDF vectorisation + weighted k-NN intent classification for
   IT service management. Zero dependencies; all inference runs locally.
   Runs unchanged in Node.js and in the browser (UMD).
   ========================================================================= */
(function (root) {
  "use strict";

  const VERSION = "1.0.0";

  // ---- 1. Training data: intents -> example utterances -------------------
  const TRAINING = {
    greeting: [
      "hi", "hello", "hey there", "good morning", "hello there", "hi team",
      "morning", "hey", "greetings", "good afternoon", "hello it support"
    ],
    goodbye: [
      "bye", "thanks bye", "goodbye", "that is all thanks", "see you",
      "thank you that is all", "no that is everything", "we are done",
      "thanks for the help", "cheers bye", "ok all good thanks"
    ],
    password_reset: [
      "reset my password", "i forgot my password", "need to change my password",
      "password reset please", "can not remember my password",
      "help me reset password", "i need a new password", "my password expired",
      "how do i reset my windows password", "forgot login password",
      "change my domain password"
    ],
    account_unlock: [
      "my account is locked", "unlock my account", "i am locked out",
      "account locked after wrong password", "can not log in account locked",
      "unlock my user account", "my login is blocked",
      "i got locked out of my account", "account suspended help",
      "locked out after too many attempts"
    ],
    vpn_connection: [
      "vpn not connecting", "can not connect to vpn", "vpn keeps dropping",
      "help with vpn", "remote access vpn issue", "vpn authentication failed",
      "unable to connect company vpn", "vpn disconnects frequently",
      "set up vpn", "vpn error on laptop", "the vpn will not connect"
    ],
    email_issue: [
      "i can not send emails", "outlook not working", "email not syncing",
      "not receiving emails", "my mailbox is full", "outlook keeps crashing",
      "can not access my email", "email stuck in outbox",
      "shared mailbox not loading", "exchange email problem",
      "exchange server issue", "my inbox will not load",
      "can not get into my mailbox", "email client problem",
      "messages not arriving"
    ],
    software_install: [
      "i need software installed", "install adobe acrobat", "request new software",
      "can you install zoom", "need access to a program",
      "software installation request", "please install slack",
      "i want photoshop installed", "need a license for software",
      "install application on my pc", "set up zoom on my pc",
      "get an app installed", "add a program to my computer",
      "provision new software", "i would like an application installed"
    ],
    software_troubleshoot: [
      "the application keeps crashing", "software is freezing", "app will not open",
      "program is very slow", "excel keeps crashing", "the software shows an error",
      "application not responding", "my app crashes on startup",
      "getting an error in the software", "program freezes when i open it",
      "app keeps shutting down", "the program hangs",
      "software error message popping up"
    ],
    printer_issue: [
      "printer not working", "can not print", "printer is offline",
      "printer says paper jam", "unable to print documents",
      "printer not detected", "add a network printer", "printing comes out blank",
      "printer driver issue", "scanner not working",
      "the printer is jammed", "printer connection problem",
      "can not connect to the printer", "print job stuck",
      "printer keeps going offline"
    ],
    wifi_network: [
      "wifi not working", "can not connect to wifi", "no internet connection",
      "network is down", "internet very slow", "wifi keeps disconnecting",
      "can not get on the network", "ethernet not working", "no network access",
      "lost connection to office network"
    ],
    hardware_request: [
      "i need a new laptop", "request a monitor", "my keyboard is broken",
      "need a docking station", "request new hardware",
      "laptop battery not charging", "need a second monitor", "mouse not working",
      "request a headset", "my laptop screen is cracked"
    ],
    ticket_status: [
      "what is the status of my ticket", "check my ticket status",
      "any update on my request", "status of my incident", "is my ticket resolved",
      "track my support ticket", "update on my ticket", "where is my request",
      "has my ticket been actioned", "ticket progress"
    ],
    create_ticket: [
      "i want to raise a ticket", "log a new issue", "create a support ticket",
      "open a ticket", "i need to report a problem", "raise a request",
      "submit an it ticket", "i would like to log an incident",
      "report an issue to it", "file a support request"
    ],
    speak_to_human: [
      "i want to talk to a person", "connect me to an agent",
      "speak to support staff", "transfer me to a human", "i need a real person",
      "can i talk to someone", "get me an it technician",
      "escalate to a human agent", "this is not helping i want a person",
      "live agent please", "put me through to an agent",
      "human support please", "let me speak with the helpdesk",
      "i prefer to speak to staff", "connect me to it personnel"
    ]
  };

  // ---- 2. Held-out test set (different phrasings) for evaluation ----------
  const TEST_SET = [
    ["good evening", "greeting"],
    ["hey can you help", "greeting"],
    ["hello are you there", "greeting"],
    ["hi i need some help", "greeting"],
    ["ok thanks goodbye", "goodbye"],
    ["that will be all", "goodbye"],
    ["appreciate it bye", "goodbye"],
    ["i am all set thank you", "goodbye"],
    ["i need to reset my login password", "password_reset"],
    ["forgotten my password again", "password_reset"],
    ["how can i change my expired password", "password_reset"],
    ["lost my password help", "password_reset"],
    ["my windows password is not working", "password_reset"],
    ["please unlock my profile", "account_unlock"],
    ["i have been locked out of my pc", "account_unlock"],
    ["my account got locked", "account_unlock"],
    ["too many failed logins now locked", "account_unlock"],
    ["can you unlock my login", "account_unlock"],
    ["my vpn will not connect today", "vpn_connection"],
    ["having trouble with the company vpn", "vpn_connection"],
    ["vpn keeps cutting out", "vpn_connection"],
    ["cannot establish vpn connection", "vpn_connection"],
    ["remote vpn access not working", "vpn_connection"],
    ["outlook will not open my inbox", "email_issue"],
    ["i am not getting any new mail", "email_issue"],
    ["my emails are not sending", "email_issue"],
    ["exchange is down for me", "email_issue"],
    ["mailbox keeps saying full", "email_issue"],
    ["could you set up zoom for me", "software_install"],
    ["i need acrobat on my machine", "software_install"],
    ["requesting installation of slack", "software_install"],
    ["please add photoshop to my laptop", "software_install"],
    ["need a new program installed", "software_install"],
    ["the app crashed again", "software_troubleshoot"],
    ["excel freezes every time", "software_troubleshoot"],
    ["my program throws an error", "software_troubleshoot"],
    ["software stops responding", "software_troubleshoot"],
    ["application is extremely slow", "software_troubleshoot"],
    ["the office printer will not print", "printer_issue"],
    ["getting a paper jam error", "printer_issue"],
    ["printer shows as offline", "printer_issue"],
    ["my prints come out empty", "printer_issue"],
    ["need to connect to a printer", "printer_issue"],
    ["there is no internet at my desk", "wifi_network"],
    ["the wifi dropped again", "wifi_network"],
    ["i can not reach the network", "wifi_network"],
    ["internet is crawling today", "wifi_network"],
    ["lost connection to the office network", "wifi_network"],
    ["can i get a replacement keyboard", "hardware_request"],
    ["i need an additional monitor", "hardware_request"],
    ["my mouse stopped working", "hardware_request"],
    ["requesting a docking station", "hardware_request"],
    ["laptop will not charge anymore", "hardware_request"],
    ["is there any progress on my ticket", "ticket_status"],
    ["can you check my incident", "ticket_status"],
    ["what happened to my request", "ticket_status"],
    ["update on my ticket please", "ticket_status"],
    ["did my ticket get resolved", "ticket_status"],
    ["i would like to raise a new issue", "create_ticket"],
    ["please open a support ticket", "create_ticket"],
    ["need to log a problem with it", "create_ticket"],
    ["can you file a ticket for me", "create_ticket"],
    ["report this to the service desk", "create_ticket"],
    ["let me talk to a real agent", "speak_to_human"],
    ["transfer me to support please", "speak_to_human"],
    ["i want a human not a bot", "speak_to_human"],
    ["connect me with a technician", "speak_to_human"],
    ["escalate this to a person", "speak_to_human"]
  ];

  // ---- 3. Text preprocessing --------------------------------------------
  const STOPWORDS = new Set([
    "a","an","the","is","are","am","be","been","being","do","does","did","done",
    "i","me","my","mine","we","our","ours","you","your","yours","it","its",
    "to","of","in","on","at","for","with","and","or","but","so","please",
    "can","could","would","will","shall","should","may","might","get","got",
    "have","has","had","this","that","these","those","there","here","help",
    "need","want","like","just","very","really","again","today","now","some",
    "me","im","ive","id","ill","u","pls"
  ]);

  function stem(token) {
    // light suffix stripper — conservative to avoid collapsing distinct words
    let t = token;
    if (t.length > 4 && t.endsWith("ing")) t = t.slice(0, -3);
    else if (t.length > 4 && t.endsWith("ies")) t = t.slice(0, -3) + "y";
    else if (t.length > 4 && t.endsWith("ed")) t = t.slice(0, -2);
    else if (t.length > 3 && t.endsWith("es")) t = t.slice(0, -2);
    else if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) t = t.slice(0, -1);
    return t;
  }

  function preprocess(text) {
    return String(text)
      .toLowerCase()
      .replace(/n't/g, " not")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter(w => !STOPWORDS.has(w))
      .map(stem)
      .filter(Boolean);
  }

  // ---- 4. Model: build TF-IDF document vectors --------------------------
  let DOCS = [];        // { intent, tokens, vec(Map), norm }
  let IDF = new Map();
  let INTENTS = [];

  function buildModel() {
    DOCS = [];
    INTENTS = Object.keys(TRAINING);
    const corpus = [];
    INTENTS.forEach(intent => {
      TRAINING[intent].forEach(utt => {
        corpus.push({ intent, tokens: preprocess(utt) });
      });
    });
    const N = corpus.length;
    const df = new Map();
    corpus.forEach(d => {
      new Set(d.tokens).forEach(t => df.set(t, (df.get(t) || 0) + 1));
    });
    IDF = new Map();
    df.forEach((count, term) => IDF.set(term, Math.log(N / (1 + count)) + 1));

    DOCS = corpus.map(d => {
      const vec = tfidfVector(d.tokens);
      return { intent: d.intent, tokens: d.tokens, vec, norm: l2norm(vec) };
    });
    return { docCount: N, vocabSize: IDF.size, intentCount: INTENTS.length };
  }

  function tfidfVector(tokens) {
    const tf = new Map();
    tokens.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
    const vec = new Map();
    tf.forEach((count, term) => {
      const idf = IDF.get(term);
      if (idf !== undefined) vec.set(term, count * idf);
    });
    return vec;
  }

  function l2norm(vec) {
    let s = 0;
    vec.forEach(v => (s += v * v));
    return Math.sqrt(s) || 1e-9;
  }

  function cosine(vecA, normA, vecB, normB) {
    let dot = 0;
    const [small, big] = vecA.size < vecB.size ? [vecA, vecB] : [vecB, vecA];
    small.forEach((v, k) => {
      if (big.has(k)) dot += v * big.get(k);
    });
    return dot / (normA * normB);
  }

  // ---- 5. Classify ------------------------------------------------------
  const K = 5;
  const THRESHOLD = 0.18; // below this confidence -> fallback

  function classify(text) {
    const t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());
    const tokens = preprocess(text);
    const vec = tfidfVector(tokens);
    const norm = l2norm(vec);

    const sims = DOCS.map(d => ({ intent: d.intent, sim: cosine(vec, norm, d.vec, d.norm) }))
      .sort((a, b) => b.sim - a.sim);

    const topK = sims.slice(0, K);
    const votes = {};
    topK.forEach(n => { votes[n.intent] = (votes[n.intent] || 0) + n.sim; });

    let bestIntent = null, bestVote = -1;
    Object.keys(votes).forEach(intent => {
      if (votes[intent] > bestVote) { bestVote = votes[intent]; bestIntent = intent; }
    });

    const confidence = sims[0] ? sims[0].sim : 0; // top single-neighbour similarity
    const t1 = (typeof performance !== "undefined" ? performance.now() : Date.now());

    const recognized = confidence >= THRESHOLD && tokens.length > 0;

    // top-3 distinct candidate intents, each scored by its best neighbour
    const alternatives = [];
    const seen = new Set();
    for (const s of sims) {
      if (seen.has(s.intent)) continue;
      seen.add(s.intent);
      alternatives.push({ intent: s.intent, score: Number(s.sim.toFixed(3)) });
      if (alternatives.length === 3) break;
    }

    return {
      intent: recognized ? bestIntent : "fallback",
      confidence: Number(confidence.toFixed(4)),
      recognized,
      tokens,
      latencyMs: Number((t1 - t0).toFixed(3)),
      alternatives
    };
  }

  // ---- 6. Entity extraction ---------------------------------------------
  const SOFTWARE = ["zoom","slack","photoshop","acrobat","adobe","excel","outlook",
    "teams","chrome","word","powerpoint","onedrive","sharepoint","jira"];
  function extractEntities(text) {
    const lower = String(text).toLowerCase();
    const ents = {};
    const ticket = lower.match(/\b(inc|tkt|req|chg)[-]?\d{4,8}\b/i);
    if (ticket) ents.ticketId = ticket[0].toUpperCase().replace(/^([A-Z]+)/, "$1");
    const email = lower.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/);
    if (email) ents.email = email[0];
    const sw = SOFTWARE.filter(s => new RegExp("\\b" + s + "\\b").test(lower));
    if (sw.length) ents.software = sw;
    return ents;
  }

  // ---- 7. Evaluation harness --------------------------------------------
  function evaluate() {
    if (!DOCS.length) buildModel();
    const labels = INTENTS.slice();
    const confusion = {}; labels.forEach(a => { confusion[a] = {}; labels.forEach(b => confusion[a][b] = 0); });
    let correct = 0, fallbacks = 0;
    let sumConf = 0, sumConfCorrect = 0, sumConfWrong = 0, nWrong = 0;
    let sumLatency = 0;
    const tp = {}, fp = {}, fn = {};
    labels.forEach(l => { tp[l] = 0; fp[l] = 0; fn[l] = 0; });

    TEST_SET.forEach(([text, gold]) => {
      const r = classify(text);
      sumConf += r.confidence; sumLatency += r.latencyMs;
      const pred = r.recognized ? r.intent : "fallback";
      if (pred === "fallback") fallbacks++;
      if (confusion[gold] && confusion[gold][pred] !== undefined) confusion[gold][pred]++;
      if (pred === gold) {
        correct++; tp[gold]++; sumConfCorrect += r.confidence;
      } else {
        nWrong++; sumConfWrong += r.confidence;
        if (fp[pred] !== undefined) fp[pred]++;
        fn[gold]++;
      }
    });

    const total = TEST_SET.length;
    const perIntent = labels.map(l => {
      const prec = tp[l] + fp[l] > 0 ? tp[l] / (tp[l] + fp[l]) : 0;
      const rec = tp[l] + fn[l] > 0 ? tp[l] / (tp[l] + fn[l]) : 0;
      const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
      const support = TEST_SET.filter(([, g]) => g === l).length;
      return { intent: l, precision: prec, recall: rec, f1, support };
    });

    const macro = field => perIntent.reduce((s, p) => s + p[field], 0) / perIntent.length;

    return {
      total,
      accuracy: correct / total,
      correct,
      fallbacks,
      fallbackRate: fallbacks / total,
      avgConfidence: sumConf / total,
      avgConfidenceCorrect: correct ? sumConfCorrect / correct : 0,
      avgConfidenceWrong: nWrong ? sumConfWrong / nWrong : 0,
      avgLatencyMs: sumLatency / total,
      macroPrecision: macro("precision"),
      macroRecall: macro("recall"),
      macroF1: macro("f1"),
      perIntent,
      confusion,
      labels
    };
  }

  // ---- 8. Export --------------------------------------------------------
  const API = {
    VERSION, TRAINING, TEST_SET, buildModel, classify, extractEntities, evaluate,
    get intents() { return INTENTS.slice(); }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.ServiceMindEngine = API;
})(typeof window !== "undefined" ? window : globalThis);
