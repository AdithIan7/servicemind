/* ServiceMind — Enterprise IT Service Desk · application layer */
(function(){
  "use strict";
  const E = window.ServiceMindEngine;
  const model = E.buildModel();

  const stream = document.getElementById('stream');
  const input  = document.getElementById('input');
  document.getElementById('modelTag').textContent = model.intentCount + ' intents · ' + model.docCount + ' utterances';
  document.getElementById('verTag').textContent = 'v' + E.VERSION;
  document.getElementById('footNote').textContent =
    'ServiceMind v' + E.VERSION + ' · ' + model.intentCount + ' intents · ' + model.docCount +
    ' training utterances · ' + model.vocabSize + ' vocabulary terms · All inference runs locally — no conversation data leaves this device';

  // ---- intents that get a resolution prompt ----
  const RESOLVABLE = new Set(['password_reset','account_unlock','vpn_connection','email_issue',
    'software_troubleshoot','printer_issue','wifi_network']);

  // ---- display labels for intents ----
  const LABEL = {
    greeting:'Greeting', goodbye:'Session close', password_reset:'Password reset',
    account_unlock:'Account unlock', vpn_connection:'VPN connectivity', email_issue:'Email & messaging',
    software_install:'Software provisioning', software_troubleshoot:'Application fault',
    printer_issue:'Print services', wifi_network:'Network & Wi-Fi', hardware_request:'Hardware request',
    ticket_status:'Ticket status', create_ticket:'New ticket', speak_to_human:'Agent handoff',
    fallback:'Unrecognized'
  };
  const label = intent => LABEL[intent] || intent;

  // ---- mock ticket DB ----
  const TICKETS = {
    'INC0012345':{status:'In progress',summary:'Outlook not syncing mail',team:'Tier 2 · Messaging',updated:'2 hours ago',priority:'P3'},
    'INC0098765':{status:'Resolved',summary:'VPN authentication failure',team:'Network team',updated:'yesterday',priority:'P2'},
    'TKT-4821':{status:'Awaiting your reply',summary:'New monitor request',team:'Hardware desk',updated:'3 days ago',priority:'P4'},
    'REQ0007781':{status:'Approved · provisioning',summary:'Adobe Acrobat license',team:'Software asset mgmt',updated:'5 hours ago',priority:'P4'}
  };
  let ticketSeq = 14002;
  const newTicketId = () => 'INC00' + (ticketSeq++);

  // ---- session metrics ----
  const M = {msgs:0, recognized:0, resolved:0, unresolved:0, latencySum:0, escalations:0, intents:{}};
  let pending = null; // {type:'awaitTicketId'|'awaitTicketDesc'}

  // ---- helpers ----
  function el(tag, cls, html){const e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e;}
  function scroll(){stream.scrollTop = stream.scrollHeight;}
  function stamp(){return new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});}

  function addUser(text, cls){
    const m = el('div','msg user');
    m.appendChild(el('div','who','YOU · '+stamp()));
    m.appendChild(el('div','bubble', escapeHtml(text)));
    if(cls){
      const name = cls.recognized ? label(cls.intent) : label('fallback');
      const tag = el('div','intent-tag', escapeHtml(name) +' · <span class="pct">'+ Math.round(cls.confidence*100) +'%</span>');
      m.appendChild(tag);
    }
    stream.appendChild(m); scroll();
  }
  function typing(){
    const t = el('div','msg bot'); t.id='typing';
    const dots = el('div','typing','<span></span><span></span><span></span>');
    t.appendChild(dots); stream.appendChild(t); scroll(); return t;
  }
  function addBot(html, opts){
    opts = opts||{};
    const m = el('div','msg bot');
    m.appendChild(el('div','who','SERVICEMIND · '+stamp()));
    m.appendChild(el('div','bubble', html));
    if(opts.resolvable){
      const fb = el('div','feedback');
      const yes = el('button','fb yes','✓ Issue resolved'); const no = el('button','fb no','Escalate to agent');
      fb.appendChild(yes); fb.appendChild(no); m.appendChild(fb);
      yes.onclick=()=>{M.resolved++; fb.replaceWith(doneNote('Marked as resolved — no ticket required.','good')); renderMetrics();};
      no.onclick=()=>{M.unresolved++; M.escalations++; fb.replaceWith(doneNote('Escalating to a service desk agent…','esc'));
        renderMetrics(); setTimeout(()=>{const id=newTicketId(); TICKETS[id]={status:'Open · assigned',summary:'Escalated from self-service',team:'Tier 2 support',updated:'just now',priority:'P3'};
          botFlow('I have raised <code>'+id+'</code> and routed it to a Tier 2 engineer with the full context of this conversation. You will receive an email confirmation shortly.');},560);};
    }
    stream.appendChild(m); scroll();
  }
  function doneNote(t,kind){return el('div','fb-done '+(kind||''), t);}
  function escapeHtml(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

  // bot reply with realistic delay
  function botFlow(html, opts){
    const t = typing();
    setTimeout(()=>{ t.remove(); addBot(html, opts); }, 430 + Math.random()*260);
  }

  // ---- response generation ----
  function respond(text, result, ents){
    const intent = result.recognized ? result.intent : 'fallback';

    if(pending){ handlePending(text); return; }

    switch(intent){
      case 'greeting':
        return botFlow('<span class="lead">Welcome to ServiceMind</span>I can assist with password resets, account unlocks, VPN and network connectivity, email, printing, software provisioning, hardware requests, and ticket management. How can I help you today?');
      case 'goodbye':
        return botFlow('Thank you for using ServiceMind. This session is now closed — you can start a new request at any time.');
      case 'password_reset':
        return botFlow('<span class="lead">Password reset</span>You can complete this through self-service in about a minute:<ul><li>Open the <code>Self-Service Password Portal</code> on the intranet</li><li>Verify your identity with your MFA prompt</li><li>Set a new password (12+ characters, not previously used)</li></ul>The change synchronises to Windows, email and VPN within approximately 5 minutes.', {resolvable:true});
      case 'account_unlock':
        return botFlow('<span class="lead">Account unlock</span>Accounts unlock automatically <b>15 minutes</b> after the last failed sign-in. To unlock immediately:<ul><li>Use the <code>Account Unlock</code> tile in the Self-Service Portal, or</li><li>Confirm your MFA prompt and I can trigger an immediate unlock</li></ul>', {resolvable:true});
      case 'vpn_connection':
        return botFlow('<span class="lead">VPN connectivity</span>Recommended steps, in order:<ul><li>Switch network (e.g. a phone hotspot) to rule out local Wi-Fi issues</li><li>Sign out of the VPN client and sign back in to refresh your token</li><li>Confirm the client is on the latest approved version</li></ul>If the issue persists, let me know and I will log it with the Network team.', {resolvable:true});
      case 'email_issue':
        return botFlow('<span class="lead">Email &amp; messaging</span>Please try the following:<ul><li>Close and reopen Outlook, then run <code>Send/Receive → Update Folder</code></li><li>Check your mailbox size — exceeding quota blocks new mail</li><li>Open web mail to determine whether it is a client or server issue</li></ul>', {resolvable:true});
      case 'software_install': {
        const sw = ents.software ? ents.software.join(', ') : null;
        const id = 'REQ00' + (ticketSeq++);
        TICKETS[id] = {status:'Submitted · pending approval', summary:(sw?('Install '+sw):'Software install request'), team:'Software asset mgmt', updated:'just now', priority:'P4'};
        return botFlow('<span class="lead">Software provisioning</span>'+(sw?('I have submitted a request to install <b>'+escapeHtml(sw)+'</b>. '):'I have submitted your software request. ')+'Your tracking reference is <code>'+id+'</code>. Standard catalogue applications are typically approved and deployed within one business day.');
      }
      case 'software_troubleshoot':
        return botFlow('<span class="lead">Application fault</span>Recommended stabilisation steps:<ul><li>Fully close the application (confirm it is not still running in Task Manager)</li><li>Restart the machine to clear memory</li><li>Confirm no pending updates are mid-installation</li></ul>', {resolvable:true});
      case 'printer_issue':
        return botFlow('<span class="lead">Print services</span>Most common causes:<ul><li>Confirm the printer is powered on and showing <b>Ready</b> (not offline)</li><li>Clear any stuck job in the print queue</li><li>Re-add the printer by name from <code>Add a printer</code></li></ul>', {resolvable:true});
      case 'wifi_network':
        return botFlow('<span class="lead">Network &amp; Wi-Fi</span>Please try:<ul><li>Toggle Wi-Fi off and on, then reconnect to the corporate SSID</li><li>Forget the network and rejoin to refresh credentials</li><li>If colleagues nearby are also affected, it may be a local outage</li></ul>', {resolvable:true});
      case 'hardware_request': {
        const id = newTicketId();
        TICKETS[id] = {status:'Submitted · pending approval', summary:'Hardware request', team:'Hardware desk', updated:'just now', priority:'P4'};
        return botFlow('<span class="lead">Hardware request</span>I have raised <code>'+id+'</code> with the Hardware desk. They will confirm stock availability and your manager’s approval, then arrange delivery or collection.');
      }
      case 'ticket_status': {
        if(ents.ticketId && TICKETS[ents.ticketId]) return botFlow(renderTicket(ents.ticketId));
        if(ents.ticketId) return botFlow('I could not find <code>'+escapeHtml(ents.ticketId)+'</code>. Please double-check the reference, or describe the issue and I will open a new ticket.');
        pending = {type:'awaitTicketId'};
        return botFlow('Certainly — what is your ticket reference? It follows the format <code>INC0012345</code> or <code>TKT-4821</code>.');
      }
      case 'create_ticket':
        pending = {type:'awaitTicketDesc'};
        return botFlow('I can log that for you. Please describe the problem in one line.');
      case 'speak_to_human': {
        M.escalations++;
        const id = newTicketId();
        TICKETS[id] = {status:'Open · queued for agent', summary:'Live agent requested', team:'Service desk · Tier 1', updated:'just now', priority:'P3'};
        renderMetrics();
        return botFlow('<span class="lead">Connecting you with an agent</span>You have been placed in the agent queue, and I have raised <code>'+id+'</code> so the agent has full context. Typical wait time is a few minutes.');
      }
      default:
        M.escalations++;
        renderMetrics();
        return botFlow('<span class="lead">Request not recognised</span>I could not confidently match that to a known service category. You can rephrase your request, or I can <b>log a ticket</b> with the service desk — simply say “raise a ticket”.');
    }
  }

  function handlePending(text){
    const t = pending.type; pending = null;
    if(t==='awaitTicketId'){
      const e = E.extractEntities(text);
      if(e.ticketId && TICKETS[e.ticketId]) return botFlow(renderTicket(e.ticketId));
      if(e.ticketId) return botFlow('There is no record for <code>'+escapeHtml(e.ticketId)+'</code>. It may have been closed or the reference mistyped.');
      return botFlow('That does not appear to be a valid reference. Ticket IDs follow the format <code>INC0012345</code>. Please try again, or say “raise a ticket”.');
    }
    if(t==='awaitTicketDesc'){
      const id = newTicketId();
      TICKETS[id] = {status:'Open · triaging', summary:text.slice(0,60), team:'Service desk · Tier 1', updated:'just now', priority:'P3'};
      return botFlow('<span class="lead">Ticket created</span>Reference <code>'+id+'</code> — “'+escapeHtml(text.slice(0,80))+'”. It is with the service desk for triage and you will receive email updates.');
    }
  }

  function renderTicket(id){
    const t = TICKETS[id];
    return '<span class="lead">Ticket '+id+'</span><ul><li><b>Status:</b> '+t.status+'</li><li><b>Summary:</b> '+escapeHtml(t.summary)+'</li><li><b>Assigned to:</b> '+t.team+'</li><li><b>Priority:</b> '+t.priority+' · updated '+t.updated+'</li></ul>';
  }

  // ---- intent analysis render ----
  function renderXray(result, ents){
    const conf = result.confidence;
    const low = !result.recognized || conf < 0.35;
    document.getElementById('latTag').textContent = result.latencyMs.toFixed(2)+' ms';
    const intentName = result.recognized ? label(result.intent) : label('fallback');
    let html = '';
    html += '<div class="xline"><span class="k">DETECTED INTENT</span></div>';
    html += '<div class="xintent" style="'+(low?'color:var(--amber)':'')+'">'+escapeHtml(intentName)+'</div>';
    html += '<div class="meter '+(low?'low':'')+'"><i style="width:'+Math.min(100,Math.round(conf*100))+'%"></i></div>';
    html += '<div class="conf-row"><span>confidence <b>'+(conf*100).toFixed(1)+'%</b></span><span>'+(result.recognized?'above threshold':'below threshold → fallback')+'</span></div>';

    html += '<div class="sub-h">Ranked alternatives</div>';
    result.alternatives.forEach(a=>{
      html += '<div class="alt"><span class="name">'+escapeHtml(label(a.intent))+'</span><span class="bar"><i style="width:'+Math.min(100,Math.round(a.score*100))+'%"></i></span><span class="v">'+a.score.toFixed(2)+'</span></div>';
    });

    html += '<div class="sub-h">Tokens (post-processing)</div>';
    html += '<div class="tokens">'+(result.tokens.length? result.tokens.map(t=>'<span class="tok">'+escapeHtml(t)+'</span>').join('') : '<span class="xray-empty" style="padding:0">— none —</span>')+'</div>';

    const ek = Object.keys(ents);
    html += '<div class="sub-h">Extracted entities</div>';
    if(ek.length){
      html += '<div class="ent">'+ek.map(k=>'<span class="e"><span>'+k+':</span> '+escapeHtml(Array.isArray(ents[k])?ents[k].join(', '):ents[k])+'</span>').join('')+'</div>';
    } else { html += '<div class="xray-empty" style="padding:0">none detected</div>'; }

    document.getElementById('xray').innerHTML = html;
  }

  // ---- metrics render ----
  function renderMetrics(){
    document.getElementById('mMsgs').textContent = M.msgs;
    document.getElementById('mRecog').textContent = M.msgs ? Math.round(M.recognized/M.msgs*100)+'%' : '—';
    const fb = M.resolved + M.unresolved;
    document.getElementById('mResolve').textContent = fb ? Math.round(M.resolved/fb*100)+'%' : '—';
    document.getElementById('mLat').textContent = M.msgs ? (M.latencySum/M.msgs).toFixed(2)+' ms' : '—';
    document.getElementById('escTag').textContent = M.escalations ? (M.escalations+' escalated') : '';

    const entries = Object.entries(M.intents).sort((a,b)=>b[1]-a[1]);
    const dist = document.getElementById('dist');
    if(!entries.length){ dist.innerHTML='<div class="dist-empty">No traffic yet.</div>'; return; }
    const max = entries[0][1];
    dist.innerHTML = entries.map(([k,v])=>'<div class="drow"><span class="dn">'+escapeHtml(label(k))+'</span><span class="db"><i style="width:'+Math.round(v/max*100)+'%"></i></span><span class="dv">'+v+'</span></div>').join('');
  }

  // ---- main send ----
  function send(text){
    text = (text||input.value).trim();
    if(!text) return;
    input.value='';
    const result = E.classify(text);
    const ents = E.extractEntities(text);

    M.msgs++; M.latencySum += result.latencyMs;
    if(result.recognized){ M.recognized++; const key = result.intent; M.intents[key]=(M.intents[key]||0)+1; }
    else { M.intents['fallback']=(M.intents['fallback']||0)+1; }

    addUser(text, result);
    renderXray(result, ents);
    renderMetrics();
    respond(text, result, ents);
  }

  // ---- evaluation modal ----
  function openEval(){
    const r = E.evaluate();
    const pct = x => (x*100).toFixed(1)+'%';
    let html = '';
    html += '<p class="eval-note">Measured against a <b>held-out test set of '+r.total+' utterances</b> the model never trained on, phrased differently from the '+model.docCount+' training examples. Every figure below is recomputed live and is fully reproducible.</p>';
    html += '<div class="eval-grid">'
      + metricBox('violet', pct(r.accuracy),'Accuracy')
      + metricBox('teal', pct(r.macroF1),'Macro F1')
      + metricBox('teal', pct(r.macroPrecision),'Macro precision')
      + metricBox('teal', pct(r.macroRecall),'Macro recall')
      + '</div>';
    html += '<div class="eval-grid" style="margin-bottom:20px">'
      + metricBox('green', pct(1-r.fallbackRate),'In-scope routed')
      + metricBox('amber', r.avgLatencyMs.toFixed(2)+'ms','Avg inference')
      + metricBox('violet', r.avgConfidenceCorrect.toFixed(2),'Conf · correct')
      + metricBox('amber', r.avgConfidenceWrong.toFixed(2),'Conf · wrong')
      + '</div>';
    html += '<table class="ev"><thead><tr><th>Intent</th><th>Precision</th><th>Recall</th><th>F1</th><th>n</th></tr></thead><tbody>';
    r.perIntent.forEach(p=>{
      const cls = p.f1>=0.85?'tag-good':(p.f1>=0.7?'tag-mid':'');
      html += '<tr><td>'+escapeHtml(label(p.intent))+'</td><td>'+pct(p.precision)+'</td><td>'+pct(p.recall)+'</td>'
        + '<td class="'+cls+'">'+pct(p.f1)+'<span class="mini"><i style="width:'+Math.round(p.f1*100)+'%"></i></span></td>'
        + '<td>'+p.support+'</td></tr>';
    });
    html += '</tbody></table>';
    document.getElementById('evalBody').innerHTML = html;
    document.getElementById('overlay').classList.add('show');
  }
  function metricBox(c,v,l){return '<div class="metric '+c+'"><div class="v">'+v+'</div><div class="l">'+l+'</div></div>';}

  // ---- export ----
  function exportSession(){
    const data = {
      product:'ServiceMind', version:E.VERSION,
      generatedAt:new Date().toISOString(),
      model, metrics:{
        messages:M.msgs, intentRecognitionRate: M.msgs?M.recognized/M.msgs:0,
        resolvedFeedback:M.resolved, unresolvedFeedback:M.unresolved,
        selfServiceResolutionRate:(M.resolved+M.unresolved)?M.resolved/(M.resolved+M.unresolved):0,
        avgResponseMs: M.msgs?M.latencySum/M.msgs:0, escalations:M.escalations,
        intentDistribution:M.intents
      },
      evaluation: E.evaluate()
    };
    const blob = new Blob([JSON.stringify(data,null,2)], {type:'application/json'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download='servicemind_session_report.json'; a.click(); URL.revokeObjectURL(a.href);
  }

  // ---- chips ----
  const CHIPS = ['Reset my password','My VPN won’t connect','Status of ticket INC0012345','Install Adobe Acrobat','Printer is offline','Speak to an agent'];
  const chipWrap = document.getElementById('chips');
  CHIPS.forEach(c=>{const b=el('button','chip',c); b.onclick=()=>send(c); chipWrap.appendChild(b);});

  // ---- wire up ----
  document.getElementById('sendBtn').onclick=()=>send();
  input.addEventListener('keydown',e=>{if(e.key==='Enter')send();});
  document.getElementById('evalBtn').onclick=openEval;
  document.getElementById('closeEval').onclick=()=>document.getElementById('overlay').classList.remove('show');
  document.getElementById('overlay').addEventListener('click',e=>{if(e.target.id==='overlay')e.currentTarget.classList.remove('show');});
  document.getElementById('exportBtn').onclick=exportSession;
  document.querySelectorAll('.mob-tabs .btn').forEach(b=>b.onclick=()=>{
    document.body.className = b.dataset.view==='ops'?'view-ops':'view-chat';
    document.querySelectorAll('.mob-tabs .btn').forEach(x=>x.classList.remove('primary')); b.classList.add('primary');
  });

  // greeting
  renderMetrics();
  setTimeout(()=>addBot('<span class="lead">Welcome to ServiceMind</span>Your enterprise IT service desk. I can assist with password resets, account unlocks, VPN, email, Wi-Fi, printing, software, hardware, and ticket status. Select a suggestion below, or describe your issue.'), 250);
})();
