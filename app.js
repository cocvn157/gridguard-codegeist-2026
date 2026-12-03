import{e as oe}from"./chunk-65QTY233.js";var M="0".repeat(64),Oe=new Uint32Array([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]);function L(e,t){return e>>>t|e<<32-t}function Se(e){let t=new TextEncoder().encode(e),a=t.length*8,n=Math.ceil((t.length+9)/64)*64,o=new Uint8Array(n);o.set(t),o[t.length]=128;let r=new DataView(o.buffer),d=Math.floor(a/4294967296),f=a>>>0;r.setUint32(n-8,d,!1),r.setUint32(n-4,f,!1);let c=1779033703,s=3144134277,g=1013904242,u=2773480762,m=1359893119,v=2600822924,p=528734635,h=1541459225,w=new Uint32Array(64);for(let N=0;N<n;N+=64){for(let y=0;y<16;y++)w[y]=r.getUint32(N+y*4,!1);for(let y=16;y<64;y++){let A=L(w[y-15],7)^L(w[y-15],18)^w[y-15]>>>3,D=L(w[y-2],17)^L(w[y-2],19)^w[y-2]>>>10;w[y]=w[y-16]+A+w[y-7]+D>>>0}let S=c,O=s,k=g,T=u,$=m,x=v,E=p,B=h;for(let y=0;y<64;y++){let A=L($,6)^L($,11)^L($,25),D=$&x^~$&E,Z=B+A+D+Oe[y]+w[y]>>>0,Y=L(S,2)^L(S,13)^L(S,22),X=S&O^S&k^O&k,K=Y+X>>>0;B=E,E=x,x=$,$=T+Z>>>0,T=k,k=O,O=S,S=Z+K>>>0}c=c+S>>>0,s=s+O>>>0,g=g+k>>>0,u=u+T>>>0,m=m+$>>>0,v=v+x>>>0,p=p+E>>>0,h=h+B>>>0}return[c,s,g,u,m,v,p,h].map(N=>N.toString(16).padStart(8,"0")).join("")}function j(e){let t=[e.seq,e.timestampIso,e.orderId,e.jiraIssueKey,e.verdict,e.approverId,e.approverName,e.approverRole,e.rationale,e.readinessScore,e.prevHash].join("|");return Se(t)}function P(e){if(e.length===0)return{valid:!0,entryCount:0,brokenAtSeq:null,latestHash:M,message:"Genesis dispatch clearance ledger ready (0 entries recorded)."};let t=M;for(let a=0;a<e.length;a++){let n=e[a],o=a+1;if(n.seq!==o||n.prevHash!==t)return{valid:!1,entryCount:e.length,brokenAtSeq:n.seq,latestHash:e[e.length-1].entryHash,message:`Hash-chain link mismatch detected at entry #${n.seq}.`};if(j({seq:n.seq,timestampIso:n.timestampIso,orderId:n.orderId,jiraIssueKey:n.jiraIssueKey,verdict:n.verdict,approverId:n.approverId,approverName:n.approverName,approverRole:n.approverRole,rationale:n.rationale,readinessScore:n.readinessScore,prevHash:n.prevHash})!==n.entryHash)return{valid:!1,entryCount:e.length,brokenAtSeq:n.seq,latestHash:e[e.length-1].entryHash,message:`SHA-256 digest tampering detected at entry #${n.seq}.`};t=n.entryHash}return{valid:!0,entryCount:e.length,brokenAtSeq:null,latestHash:t,message:`Verified ${e.length} SHA-256 hash-chained dispatch clearance(s).`}}function pe(e,t,a,n){let o=P(a);if(!o.valid)return{ok:!1,error:`Cannot append to tampered dispatch ledger: ${o.message}`,ledger:a,verification:o};let r=n.approverId.trim(),d=n.approverName.trim(),f=(n.approverRole??"Protection Engineer").trim(),c=n.rationale.trim();if(!r||!d)return{ok:!1,error:"Approver account ID and display name are required.",ledger:a,verification:o};if(c.length<12)return{ok:!1,error:"Dispatch clearance rationale must be at least 12 characters for NERC audit traceability.",ledger:a,verification:o};if(r===e.originator.accountId||f.toLowerCase().includes("originator")||f.toLowerCase().includes("requester"))return{ok:!1,error:`Anti-Originator Self-Approval Guard: Field Switching Originator ${e.originator.displayName} (${e.originator.accountId}) cannot solo-clear Protection, System Operator, or Safety Officer switching gates.`,ledger:a,verification:o};if(n.verdict==="CLEARED_TO_SWITCH"){if(t.lotoHazardActive)return{ok:!1,error:`Re-energization blocked: ${e.substationName} still has ${e.loto.activeCrewLotoTags} active field crew LOTO tag(s) or incomplete grounding.`,ledger:a,verification:o};if(t.thermalOverloadRisk)return{ok:!1,error:`Re-energization blocked: ${e.contingency.feederId} N-1 thermal load (${e.contingency.pctRatedLoad.toFixed(1)}%) exceeds ${e.contingency.maxContinuousPct}% continuous rating.`,ledger:a,verification:o};if(!t.quorumSatisfied)return{ok:!1,error:"Re-energization blocked: Dual control-room quorum incomplete (requires Protection Engineer, System Operator, and Safety Officer signoffs).",ledger:a,verification:o};if(t.blockerCount>0)return{ok:!1,error:`Re-energization blocked: ${t.blockerCount} failing gate(s) must be remediated before recording CLEARED_TO_SWITCH.`,ledger:a,verification:o}}let g=a.length>0?a[a.length-1].entryHash:M,u=a.length+1,m=n.timestampIso??new Date().toISOString(),v={seq:u,timestampIso:m,orderId:e.orderId,jiraIssueKey:e.jiraIssueKey,verdict:n.verdict,approverId:r,approverName:d,approverRole:f,rationale:c,readinessScore:t.overallScore,prevHash:g},p={...v,entryHash:j(v)},h=[...a,p];return{ok:!0,ledger:h,verification:P(h)}}function fe(e){if(e.length===0)return[{seq:1,timestampIso:new Date().toISOString(),orderId:"DRILL",jiraIssueKey:"DRILL",verdict:"CLEARED_TO_SWITCH",approverId:"usr-tamper-drill",approverName:"Tampered Dispatch Record",approverRole:"Bypassed Control Room",rationale:"Unverified backdated re-energization override inserted without LOTO signoff.",readinessScore:100,prevHash:M,entryHash:"f".repeat(64)}];let t=e.map(a=>({...a}));return t[t.length-1]={...t[t.length-1],rationale:`${t[t.length-1].rationale} [TAMPERED_LOTO_BYPASS]`},t}function me(e,t,a,n){return[`# GridGuard Energy Substation Switching Packet \u2014 ${e.jiraIssueKey} (${e.substationName})`,"",`- **Verdict:** \`${t.verdict}\` (${t.overallScore}/100)`,`- **Voltage / Bus / Feeder:** ${e.voltageClass} \xB7 ${e.busName} \xB7 \`${e.contingency.feederId}\``,`- **N-1 Thermal Loading:** ${e.contingency.pctRatedLoad.toFixed(1)}% (${e.contingency.mvaFlow}/${e.contingency.mvaLimit} MVA vs ${e.contingency.maxContinuousPct}% max)`,`- **NERC CIP-007/010:** ${e.nercCip.relayModel} (${e.nercCip.firmwareVersion}), ${e.nercCip.daysRemainingIn35DayPatchWindow}d patch window, ${e.nercCip.openCriticalCveCount} open CVE`,`- **LOTO Crew Isolation:** ${e.loto.activeCrewLotoTags} active tag(s), grounds ${e.loto.groundSwitchesApplied?"APPLIED":"OPEN"} (${e.loto.procedurePageId})`,`- **Field Originator:** ${e.originator.displayName} (${e.originator.graphNodeId})`,`- **Dispatch Quorum:** ${t.quorumSatisfied?"Satisfied (Protection + Operator + Safety)":`Pending (${a.pendingQuorumRoles.join(", ")})`}`,"","## 6-Gate Substation Readiness Checklist",...t.gates.map(r=>`- **[${r.status}] ${r.label} (${r.score}/${r.maxScore}):** ${r.summary}`),"","## SHA-256 Dispatch Clearance Ledger",`- **Chain Integrity:** ${t.ledgerVerification.valid?"VALID":"TAMPERED"} (${t.ledgerVerification.message})`,`- **Latest Digest:** \`${t.ledgerVerification.latestHash}\``,...n.map(r=>`  - #${r.seq} \`${r.verdict}\` by ${r.approverName} (${r.approverRole}) \u2014 \`${r.entryHash.slice(0,16)}...\``)].join(`
`)}function ge(e,t,a,n){return{version:1,type:"doc",content:[{type:"heading",attrs:{level:2},content:[{type:"text",text:`GridGuard Switching Report: ${e.jiraIssueKey} \u2014 ${e.substationName} [${t.verdict}] (${t.overallScore}/100)`}]},{type:"paragraph",content:[{type:"text",text:`CIP Baseline: ${e.nercCip.baselinePageId} | LOTO: ${e.loto.procedurePageId} (${e.loto.activeCrewLotoTags} active tags) | N-1: ${e.contingency.pctRatedLoad.toFixed(1)}% | Quorum: ${t.quorumSatisfied?"Complete":`Pending (${a.pendingQuorumRoles.join(", ")})`}`}]},{type:"bulletList",content:t.gates.map(o=>({type:"listItem",content:[{type:"paragraph",content:[{type:"text",text:`[${o.status}] ${o.label} (${o.score}/${o.maxScore}): ${o.summary}`}]}]}))},{type:"paragraph",content:[{type:"text",text:`SHA-256 Dispatch Ledger (${n.length} entries): ${t.ledgerVerification.message} | Head: ${t.ledgerVerification.latestHash}`}]}]}}function R(e,t=[]){let a=P(t),n=e.nercCip.firmwareBaselineHash===e.nercCip.approvedBaselineHash,o=e.nercCip.daysRemainingIn35DayPatchWindow<=0||!n||!e.nercCip.nercCip010BaselineVerified||e.nercCip.openCriticalCveCount>0,r=18,d="PASS",f=[];(!n||!e.nercCip.nercCip010BaselineVerified)&&(r-=8,d="FAIL",f.push(`CIP-010 firmware baseline hash mismatch (${e.nercCip.firmwareBaselineHash} vs approved ${e.nercCip.approvedBaselineHash}).`)),e.nercCip.daysRemainingIn35DayPatchWindow<=0?(r-=6,d="FAIL",f.push(`NERC CIP-007 35-day security patch window expired (${e.nercCip.daysRemainingIn35DayPatchWindow}d remaining).`)):e.nercCip.daysRemainingIn35DayPatchWindow<=7&&(r-=3,d==="PASS"&&(d="WARN")),e.nercCip.openCriticalCveCount>0&&(r-=4,d="FAIL",f.push(`${e.nercCip.openCriticalCveCount} unmitigated critical BES relay CVE(s) remain open.`)),r=Math.max(0,r);let c={key:"NERC_CIP_PATCH",label:"NERC CIP-007/010 Patch Baseline",status:d,score:r,maxScore:18,summary:d==="PASS"?`${e.nercCip.relayModel} (${e.nercCip.firmwareVersion}) matches approved CIP-010 hash with ${e.nercCip.daysRemainingIn35DayPatchWindow}d patch runway.`:`${e.nercCip.relayModel} failed CIP-007/010 baseline verification (${e.nercCip.daysRemainingIn35DayPatchWindow}d window, ${e.nercCip.openCriticalCveCount} CVE).`,metrics:[`BES: ${e.nercCip.besImpactLevel}`,`Hash: ${n?"MATCH":"MISMATCH"}`,`35d Window: ${e.nercCip.daysRemainingIn35DayPatchWindow}d`,`CVEs: ${e.nercCip.openCriticalCveCount}`],blockers:f},s=e.contingency.pctRatedLoad>e.contingency.maxContinuousPct||e.contingency.contingencyOverloadLines>0,g=18,u="PASS",m=[];e.contingency.pctRatedLoad>e.contingency.maxContinuousPct?(g=Math.max(0,Math.round(18-(e.contingency.pctRatedLoad-e.contingency.maxContinuousPct)*2.5)),u="FAIL",m.push(`N-1 contingency loads ${e.contingency.feederId} to ${e.contingency.pctRatedLoad.toFixed(1)}% (exceeds ${e.contingency.maxContinuousPct.toFixed(0)}% continuous limit).`)):e.contingency.pctRatedLoad>=85&&(g=13,u="WARN"),e.contingency.contingencyOverloadLines>0&&(g=Math.min(g,4),u="FAIL",m.push(`${e.contingency.contingencyOverloadLines} adjacent transmission line(s) breach thermal rating under N-1.`));let v={key:"N1_THERMAL_MARGIN",label:"N-1 Feeder Thermal Contingency",status:u,score:g,maxScore:18,summary:u==="PASS"?`${e.contingency.feederId} holds ${e.contingency.pctRatedLoad.toFixed(1)}% N-1 loading (${e.contingency.mvaFlow}/${e.contingency.mvaLimit} MVA), safely below ${e.contingency.maxContinuousPct}% cap.`:`${e.contingency.feederId} N-1 contingency at ${e.contingency.pctRatedLoad.toFixed(1)}% rated load (${e.contingency.contingencyOverloadLines} overloaded line(s)).`,metrics:[`N-1 Load: ${e.contingency.pctRatedLoad.toFixed(1)}%`,`Max: ${e.contingency.maxContinuousPct.toFixed(0)}%`,`Flow: ${e.contingency.mvaFlow}/${e.contingency.mvaLimit} MVA`,`Overloads: ${e.contingency.contingencyOverloadLines}`],blockers:m},p=16,h="PASS",w=[];(!e.scada.primaryDnp3Online||!e.scada.secondaryIec61850Online)&&(p-=8,h="FAIL",w.push(`Redundant SCADA path degraded (DNP3: ${e.scada.primaryDnp3Online?"UP":"DOWN"}, IEC-61850: ${e.scada.secondaryIec61850Online?"UP":"DOWN"}).`)),e.scada.unacknowledgedBreakerAlarms>0&&(p-=5,h="FAIL",w.push(`${e.scada.unacknowledgedBreakerAlarms} unacknowledged breaker alarm(s): ${e.scada.alarmSummary}.`)),e.scada.rtuHeartbeatLatencyMs>250&&(p-=3,h==="PASS"&&(h="WARN")),p=Math.max(0,p);let N={key:"SCADA_RTU_INTEGRITY",label:"SCADA RTU & Breaker Telemetry",status:h,score:p,maxScore:16,summary:h==="PASS"?`${e.scada.rtuId} dual DNP3/IEC-61850 paths online at ${e.scada.rtuHeartbeatLatencyMs}ms with 0 unacked alarms.`:`${e.scada.rtuId} telemetry degraded (${e.scada.unacknowledgedBreakerAlarms} unacked alarm(s), ${e.scada.rtuHeartbeatLatencyMs}ms latency).`,metrics:[`DNP3: ${e.scada.primaryDnp3Online?"ONLINE":"DOWN"}`,`IEC-61850: ${e.scada.secondaryIec61850Online?"ONLINE":"DOWN"}`,`Heartbeat: ${e.scada.rtuHeartbeatLatencyMs}ms`,`Alarms: ${e.scada.unacknowledgedBreakerAlarms}`],blockers:w},S=!e.loto.upstreamDisconnectOpen||!e.loto.downstreamDisconnectOpen||!e.loto.groundSwitchesApplied||e.loto.activeCrewLotoTags>0,O=18,k="PASS",T=[];(!e.loto.upstreamDisconnectOpen||!e.loto.downstreamDisconnectOpen)&&(O-=7,k="FAIL",T.push("Upstream or downstream isolation disconnect blade is not verified open.")),e.loto.groundSwitchesApplied||(O-=5,k="FAIL",T.push("Protective substation ground switches are not verified applied.")),e.loto.activeCrewLotoTags>0&&(O-=6,k="FAIL",T.push(`${e.loto.activeCrewLotoTags} active field crew LOTO tag(s) remain locked \u2014 re-energization strictly prohibited.`)),O=Math.max(0,O);let $={key:"LOTO_CREW_ISOLATION",label:"LOTO Field Crew Isolation",status:k,score:O,maxScore:18,summary:k==="PASS"?`Disconnects open, grounds applied, and 0 active LOTO crew tags on ${e.loto.procedurePageId}.`:`${e.loto.activeCrewLotoTags} active LOTO tag(s) / ground verification incomplete on ${e.loto.procedurePageId}.`,metrics:[`Active Tags: ${e.loto.activeCrewLotoTags}`,`Grounds: ${e.loto.groundSwitchesApplied?"APPLIED":"OPEN"}`,`Blades: ${e.loto.upstreamDisconnectOpen&&e.loto.downstreamDisconnectOpen?"OPEN":"CLOSED"}`,`Crew Lead: ${e.loto.crewLeadName}`],blockers:T},x=15,E="PASS",B=[];if(e.isoWindow.conflictingSwitchingOrders.length>0){x-=6,E="FAIL";let b=e.isoWindow.conflictingSwitchingOrders.map(ne=>ne.orderId).join(", ");B.push(`Overlaps shared bus switching order(s): ${b}.`)}e.isoWindow.isPeakLoadWindow||e.isoWindow.isoReserveSlackMw<0?(x-=6,E="FAIL",B.push(`Scheduled inside ${e.isoWindow.isoRegion} peak-load window (${e.isoWindow.isoReserveSlackMw} MW reserve slack).`)):e.isoWindow.isoReserveSlackMw<35&&(x-=4,E==="PASS"&&(E="WARN")),x=Math.max(0,x);let y={key:"ISO_OUTAGE_WINDOW",label:"Regional ISO Outage Window",status:E,score:x,maxScore:15,summary:E==="PASS"?`${e.isoWindow.isoRegion} off-peak window (${e.isoWindow.windowLabel}) holds +${e.isoWindow.isoReserveSlackMw} MW reserve slack.`:`${e.isoWindow.isoRegion} window conflicts or lacks reserve (${e.isoWindow.isoReserveSlackMw} MW slack, ${e.isoWindow.conflictingSwitchingOrders.length} bus overlap).`,metrics:[`Region: ${e.isoWindow.isoRegion}`,`Slack: ${e.isoWindow.isoReserveSlackMw} MW`,`Peak: ${e.isoWindow.isPeakLoadWindow?"YES":"NO"}`,`Conflicts: ${e.isoWindow.conflictingSwitchingOrders.length}`],blockers:B},A=[e.protectionEngineer.signedOff,e.systemOperator.signedOff,e.safetyOfficer.signedOff].filter(Boolean).length,D=A===3&&a.valid,Z=e.originator.signedOff&&A===0,Y=A*5,X=D?"PASS":A>=1?"WARN":"FAIL",K=[];if(a.valid||(Y=0,X="FAIL",K.push(`SHA-256 dispatch ledger integrity failure: ${a.message}`)),!D){let b=[];e.protectionEngineer.signedOff||b.push("Protection Engineer"),e.systemOperator.signedOff||b.push("System Operator"),e.safetyOfficer.signedOff||b.push("Safety Officer"),b.length>0&&K.push(`Anti-Originator Guard active: requires independent signoff from ${b.join(", ")}.`)}let Ce={key:"DISPATCH_QUORUM",label:"Dual Control-Room Quorum",status:X,score:Y,maxScore:15,summary:D?`Independent Protection Engineer, System Operator, and Safety Officer quorum verified (${t.length} SHA-256 entry/entries).`:`${A}/3 independent control-room roles signed off; Field Originator solo-clearance blocked.`,metrics:[`Protection: ${e.protectionEngineer.signedOff?"SIGNED":"PENDING"}`,`Operator: ${e.systemOperator.signedOff?"SIGNED":"PENDING"}`,`Safety: ${e.safetyOfficer.signedOff?"SIGNED":"PENDING"}`,`Ledger: ${a.valid?"VALID":"TAMPERED"}`],blockers:K},ee=[c,v,N,$,y,Ce],ce=ee.reduce((b,ne)=>b+ne.score,0),ae=ee.filter(b=>b.status==="FAIL").length,de=ee.filter(b=>b.status==="WARN").length,te;return S||o||s||!a.valid||ae>=2?te="ENERGIZE_BLOCKED":ae===0&&de===0&&ce>=85&&D?te="CLEARED_TO_SWITCH":te="HOLD_REVIEW",{orderId:e.orderId,jiraIssueKey:e.jiraIssueKey,overallScore:ce,verdict:te,blockerCount:ae,warningCount:de,nercPatchOverdue:o,thermalOverloadRisk:s,lotoHazardActive:S,quorumSatisfied:D,originatorSoloApprovalBlocked:Z,gates:ee,ledgerVerification:a}}function W(e,t,a=[]){let n=R(e,a),o=JSON.parse(JSON.stringify(e)),r=[];if(t.applyRelayBaselinePatch&&(o.nercCip.firmwareBaselineHash=o.nercCip.approvedBaselineHash,o.nercCip.nercCip010BaselineVerified=!0,o.nercCip.daysRemainingIn35DayPatchWindow=Math.max(28,o.nercCip.daysRemainingIn35DayPatchWindow),o.nercCip.openCriticalCveCount=0,r.push("Applied NERC CIP-007/010 relay firmware baseline patch (+28d window)")),t.transferFeederToTieBreaker){let c=Math.max(58,Number((o.contingency.pctRatedLoad-15).toFixed(1))),s=c/Math.max(1,o.contingency.pctRatedLoad);o.contingency.pctRatedLoad=c,o.contingency.mvaFlow=Number((o.contingency.mvaFlow*s).toFixed(1)),o.contingency.contingencyOverloadLines=0,r.push(`Transferred feeder load to spare tie-breaker ${o.contingency.tieBreakerId} (${c}% N-1)`)}t.restoreScadaAndAckAlarms&&(o.scada.primaryDnp3Online=!0,o.scada.secondaryIec61850Online=!0,o.scada.rtuHeartbeatLatencyMs=Math.min(110,o.scada.rtuHeartbeatLatencyMs),o.scada.unacknowledgedBreakerAlarms=0,o.scada.alarmSummary="Dual DNP3/IEC-61850 telemetry verified and breaker alarms cleared",r.push("Restored redundant DNP3/IEC-61850 SCADA paths and acknowledged alarms")),t.clearLotoTagsAndGrounds&&(o.loto.upstreamDisconnectOpen=!0,o.loto.downstreamDisconnectOpen=!0,o.loto.groundSwitchesApplied=!0,o.loto.activeCrewLotoTags=0,o.loto.crewTags=o.loto.crewTags.map(c=>({...c,cleared:!0})),r.push("Verified disconnect blades, applied protective grounds, and cleared LOTO tags")),t.shiftOutageOffPeakWindow&&(o.isoWindow.isPeakLoadWindow=!1,o.isoWindow.isoReserveSlackMw=Math.max(48,o.isoWindow.isoReserveSlackMw+45),o.isoWindow.conflictingSwitchingOrders=[],o.isoWindow.windowLabel="01:30-04:30 Off-Peak Coordinated Window",r.push("Shifted outage to off-peak ISO window (+45 MW reserve slack, 0 bus conflicts)")),t.grantDispatchQuorum&&(o.protectionEngineer.signedOff=!0,o.systemOperator.signedOff=!0,o.safetyOfficer.signedOff=!0,r.push("Granted independent Protection Engineer, System Operator, and Safety Officer quorum"));let d=R(o,a),f=d.gates.filter(c=>{let s=n.gates.find(g=>g.key===c.key);return c.status==="PASS"&&s&&s.status!=="PASS"}).map(c=>c.label);return{orderId:e.orderId,baseline:n,simulated:d,scoreDelta:d.overallScore-n.overallScore,newlyPassedGates:f,appliedActions:r,simulatedOrder:o}}var ke=[{orderId:"GRID-401",jiraIssueKey:"GRID-401",projectKey:"GRID",substationName:"Substation Alpha-7",substationGraphNodeId:"tg:substation:alpha-7-230kv",voltageClass:"230kV",busName:"230kV Main Bus B",summary:"SEL-421 protection relay security patch & Breaker 230-B2 re-energization",originator:{accountId:"usr-field-marcus",displayName:"Marcus Chen",role:"Field Switching Originator",teamName:"Substation Field Ops",graphNodeId:"tg:user:marcus-chen",signedOff:!0},protectionEngineer:{accountId:"usr-prot-amara",displayName:"Amara Okafor",role:"Protection Engineer",teamName:"Grid Protection Engineering",graphNodeId:"tg:user:amara-okafor",signedOff:!1},systemOperator:{accountId:"usr-disp-kieran",displayName:"Kieran Patel",role:"System Operator",teamName:"Transmission Control Desk",graphNodeId:"tg:user:kieran-patel",signedOff:!1},safetyOfficer:{accountId:"usr-safe-rachel",displayName:"Rachel Lindqvist",role:"Safety Officer",teamName:"High-Voltage LOTO Safety",graphNodeId:"tg:user:rachel-lindqvist",signedOff:!1},nercCip:{besImpactLevel:"HIGH",relayModel:"SEL-421-5 Distance Relay",firmwareVersion:"R118-V1",firmwareBaselineHash:"9f8e7d6c5b4a3210",approvedBaselineHash:"4a7f2c9e1b8d3044",nercCip010BaselineVerified:!1,daysRemainingIn35DayPatchWindow:-6,openCriticalCveCount:2,baselinePageId:"CONF-CIP-401"},contingency:{feederId:"FDR-230-07B",contingencyLine:"Alpha-7 to Oakridge 230kV Tie",pctRatedLoad:97.4,maxContinuousPct:92,mvaFlow:389.6,mvaLimit:400,contingencyOverloadLines:2,tieBreakerAvailable:!0,tieBreakerId:"BK-230-TIE-2"},scada:{rtuId:"RTU-ALPHA7-02",primaryDnp3Online:!0,secondaryIec61850Online:!1,rtuHeartbeatLatencyMs:390,unacknowledgedBreakerAlarms:3,alarmSummary:"SF6 gas low-pressure pre-alarm & IEC-61850 GOOSE link down on Bay 2"},loto:{procedurePageId:"CONF-LOTO-401",upstreamDisconnectOpen:!0,downstreamDisconnectOpen:!0,groundSwitchesApplied:!1,activeCrewLotoTags:2,crewLeadName:"Devon Morales",crewTags:[{tagId:"LOTO-A7-104",holderName:"Devon Morales",equipment:"Disconnect 230-D2A",cleared:!1},{tagId:"LOTO-A7-109",holderName:"Tariq Hassan",equipment:"Breaker 230-B2 Cabinet",cleared:!1}]},isoWindow:{isoRegion:"WECC-NORTH",windowLabel:"16:00-19:00 Evening Ramp",isPeakLoadWindow:!0,isoReserveSlackMw:-18,conflictingSwitchingOrders:[{orderId:"GRID-399",busName:"230kV Main Bus B",overlapMinutes:45}]}},{orderId:"GRID-408",jiraIssueKey:"GRID-408",projectKey:"GRID",substationName:"Valley Creek Substation",substationGraphNodeId:"tg:substation:valley-creek-138kv",voltageClass:"138kV",busName:"138kV Ring Bus Section 3",summary:"ABB REL670 CIP-007 firmware roll-forward & Transformer T-4 LTC test",originator:{accountId:"usr-field-hanna",displayName:"Hanna Kowalski",role:"Field Switching Originator",teamName:"Substation Field Ops",graphNodeId:"tg:user:hanna-kowalski",signedOff:!0},protectionEngineer:{accountId:"usr-prot-amara",displayName:"Amara Okafor",role:"Protection Engineer",teamName:"Grid Protection Engineering",graphNodeId:"tg:user:amara-okafor",signedOff:!0},systemOperator:{accountId:"usr-disp-kieran",displayName:"Kieran Patel",role:"System Operator",teamName:"Transmission Control Desk",graphNodeId:"tg:user:kieran-patel",signedOff:!0},safetyOfficer:{accountId:"usr-safe-rachel",displayName:"Rachel Lindqvist",role:"Safety Officer",teamName:"High-Voltage LOTO Safety",graphNodeId:"tg:user:rachel-lindqvist",signedOff:!1},nercCip:{besImpactLevel:"MEDIUM",relayModel:"ABB REL670 Line Differential",firmwareVersion:"2.2.5.4",firmwareBaselineHash:"7c2e91b40d5a6f82",approvedBaselineHash:"7c2e91b40d5a6f82",nercCip010BaselineVerified:!0,daysRemainingIn35DayPatchWindow:11,openCriticalCveCount:0,baselinePageId:"CONF-CIP-408"},contingency:{feederId:"FDR-138-04N",contingencyLine:"Valley Creek to Eastgate 138kV",pctRatedLoad:89.5,maxContinuousPct:92,mvaFlow:214.8,mvaLimit:240,contingencyOverloadLines:0,tieBreakerAvailable:!0,tieBreakerId:"BK-138-TIE-1"},scada:{rtuId:"RTU-VCREEK-01",primaryDnp3Online:!0,secondaryIec61850Online:!0,rtuHeartbeatLatencyMs:112,unacknowledgedBreakerAlarms:0,alarmSummary:"All DNP3 and IEC-61850 telemetry channels nominal"},loto:{procedurePageId:"CONF-LOTO-408",upstreamDisconnectOpen:!0,downstreamDisconnectOpen:!0,groundSwitchesApplied:!0,activeCrewLotoTags:0,crewLeadName:"Mateo Silva",crewTags:[{tagId:"LOTO-VC-201",holderName:"Mateo Silva",equipment:"Transformer T-4 Primary",cleared:!0}]},isoWindow:{isoRegion:"PJM-WEST",windowLabel:"09:30-12:00 Midday Shoulder",isPeakLoadWindow:!1,isoReserveSlackMw:24,conflictingSwitchingOrders:[]}},{orderId:"GRID-412",jiraIssueKey:"GRID-412",projectKey:"GRID",substationName:"Harbor 500kV GIS",substationGraphNodeId:"tg:substation:harbor-500kv-gis",voltageClass:"500kV",busName:"500kV GIS Bay 3",summary:"NERC CIP-010 transient cyber-asset verification & SF6 Breaker 500-B3 calibration",originator:{accountId:"usr-field-marcus",displayName:"Marcus Chen",role:"Field Switching Originator",teamName:"Substation Field Ops",graphNodeId:"tg:user:marcus-chen",signedOff:!0},protectionEngineer:{accountId:"usr-prot-amara",displayName:"Amara Okafor",role:"Protection Engineer",teamName:"Grid Protection Engineering",graphNodeId:"tg:user:amara-okafor",signedOff:!1},systemOperator:{accountId:"usr-disp-kieran",displayName:"Kieran Patel",role:"System Operator",teamName:"Transmission Control Desk",graphNodeId:"tg:user:kieran-patel",signedOff:!0},safetyOfficer:{accountId:"usr-safe-rachel",displayName:"Rachel Lindqvist",role:"Safety Officer",teamName:"High-Voltage LOTO Safety",graphNodeId:"tg:user:rachel-lindqvist",signedOff:!1},nercCip:{besImpactLevel:"HIGH",relayModel:"GE UR D60 Line Distance",firmwareVersion:"8.20",firmwareBaselineHash:"11a4f88c203e9d12",approvedBaselineHash:"55d0b31a77c218fe",nercCip010BaselineVerified:!1,daysRemainingIn35DayPatchWindow:3,openCriticalCveCount:1,baselinePageId:"CONF-CIP-412"},contingency:{feederId:"FDR-500-03W",contingencyLine:"Harbor GIS to Coastal Intertie 500kV",pctRatedLoad:93.8,maxContinuousPct:92,mvaFlow:1125.6,mvaLimit:1200,contingencyOverloadLines:1,tieBreakerAvailable:!0,tieBreakerId:"BK-500-TIE-3"},scada:{rtuId:"RTU-HARBOR-03",primaryDnp3Online:!1,secondaryIec61850Online:!0,rtuHeartbeatLatencyMs:310,unacknowledgedBreakerAlarms:1,alarmSummary:"Primary DNP3 serial poll timeout on Bay 3 gateway"},loto:{procedurePageId:"CONF-LOTO-412",upstreamDisconnectOpen:!0,downstreamDisconnectOpen:!0,groundSwitchesApplied:!0,activeCrewLotoTags:1,crewLeadName:"Devon Morales",crewTags:[{tagId:"LOTO-HB-308",holderName:"Devon Morales",equipment:"Disconnect 500-D3",cleared:!1}]},isoWindow:{isoRegion:"CAISO-BAY",windowLabel:"02:00-05:00 Night Maintenance",isPeakLoadWindow:!1,isoReserveSlackMw:62,conflictingSwitchingOrders:[]}},{orderId:"GRID-419",jiraIssueKey:"GRID-419",projectKey:"GRID",substationName:"Northridge 115kV Yard",substationGraphNodeId:"tg:substation:northridge-115kv",voltageClass:"115kV",busName:"115kV Capacitor Bank Bus",summary:"Shunt capacitor bank Cap-115-2 relay baseline verification & off-peak restoration",originator:{accountId:"usr-field-hanna",displayName:"Hanna Kowalski",role:"Field Switching Originator",teamName:"Substation Field Ops",graphNodeId:"tg:user:hanna-kowalski",signedOff:!0},protectionEngineer:{accountId:"usr-prot-amara",displayName:"Amara Okafor",role:"Protection Engineer",teamName:"Grid Protection Engineering",graphNodeId:"tg:user:amara-okafor",signedOff:!0},systemOperator:{accountId:"usr-disp-kieran",displayName:"Kieran Patel",role:"System Operator",teamName:"Transmission Control Desk",graphNodeId:"tg:user:kieran-patel",signedOff:!0},safetyOfficer:{accountId:"usr-safe-rachel",displayName:"Rachel Lindqvist",role:"Safety Officer",teamName:"High-Voltage LOTO Safety",graphNodeId:"tg:user:rachel-lindqvist",signedOff:!0},nercCip:{besImpactLevel:"MEDIUM",relayModel:"SEL-487V Capacitor Protection",firmwareVersion:"R109-V2",firmwareBaselineHash:"e4b2081c9f6a3d55",approvedBaselineHash:"e4b2081c9f6a3d55",nercCip010BaselineVerified:!0,daysRemainingIn35DayPatchWindow:29,openCriticalCveCount:0,baselinePageId:"CONF-CIP-419"},contingency:{feederId:"FDR-115-09C",contingencyLine:"Northridge to Cedar 115kV",pctRatedLoad:64.2,maxContinuousPct:92,mvaFlow:96.3,mvaLimit:150,contingencyOverloadLines:0,tieBreakerAvailable:!0,tieBreakerId:"BK-115-TIE-1"},scada:{rtuId:"RTU-NORTH-01",primaryDnp3Online:!0,secondaryIec61850Online:!0,rtuHeartbeatLatencyMs:68,unacknowledgedBreakerAlarms:0,alarmSummary:"Dual SCADA channels verified at 68ms polling cycle"},loto:{procedurePageId:"CONF-LOTO-419",upstreamDisconnectOpen:!0,downstreamDisconnectOpen:!0,groundSwitchesApplied:!0,activeCrewLotoTags:0,crewLeadName:"Mateo Silva",crewTags:[{tagId:"LOTO-NR-411",holderName:"Mateo Silva",equipment:"Cap Bank 115-2 Ground",cleared:!0}]},isoWindow:{isoRegion:"WECC-NORTH",windowLabel:"01:00-04:00 Off-Peak Window",isPeakLoadWindow:!1,isoReserveSlackMw:94,conflictingSwitchingOrders:[]}}];function ue(){return JSON.parse(JSON.stringify(ke))}function F(e,t){if(!t)return e[0];let a=t.trim().toUpperCase();return e.find(n=>n.orderId.toUpperCase()===a||n.jiraIssueKey.toUpperCase()===a||n.substationName.toUpperCase().includes(a))??e[0]}function ye(e){let t={};for(let a of e)if(a.orderId==="GRID-419"){let n={seq:1,timestampIso:"2026-12-02T22:15:00Z",orderId:a.orderId,jiraIssueKey:a.jiraIssueKey,verdict:"CLEARED_TO_SWITCH",approverId:a.protectionEngineer.accountId,approverName:a.protectionEngineer.displayName,approverRole:a.protectionEngineer.role,rationale:"Verified SEL-487V firmware hash e4b2081c9f6a3d55, 64.2% N-1 thermal load, zero active LOTO tags, and full 3-role control-room quorum.",readinessScore:100,prevHash:M};t[a.orderId]=[{...n,entryHash:j(n)}]}else if(a.orderId==="GRID-408"){let n={seq:1,timestampIso:"2026-12-03T01:40:00Z",orderId:a.orderId,jiraIssueKey:a.jiraIssueKey,verdict:"HOLD_REVIEW",approverId:a.systemOperator.accountId,approverName:a.systemOperator.displayName,approverRole:a.systemOperator.role,rationale:"N-1 thermal contingency sits at 89.5% rated load with 24 MW ISO reserve slack; holding final energize until Safety Officer co-signs.",readinessScore:81,prevHash:M};t[a.orderId]=[{...n,entryHash:j(n)}]}else t[a.orderId]=[];return t}function xe(e,t){let a=new Map;for(let r of e)a.set(r.id,[]);for(let r of t){let d=a.get(r.from);d&&d.push(r.to)}let n=new Map;function o(r){let d=n.get(r)??0;if(d===1)return!0;if(d===2)return!1;n.set(r,1);for(let f of a.get(r)??[])if(o(f))return!0;return n.set(r,2),!1}for(let r of e)if((n.get(r.id)??0)===0&&o(r.id))return!0;return!1}function _(e,t){let a=[];e.protectionEngineer.signedOff||a.push("Protection Engineer"),e.systemOperator.signedOff||a.push("System Operator"),e.safetyOfficer.signedOff||a.push("Safety Officer");let n=t.verdict==="CLEARED_TO_SWITCH"?"healthy":t.verdict==="HOLD_REVIEW"?"warning":"blocked",o=t.nercPatchOverdue?"blocked":e.nercCip.daysRemainingIn35DayPatchWindow<=7?"warning":"healthy",r=t.lotoHazardActive?"blocked":t.thermalOverloadRisk?"warning":"healthy",d=[{id:e.originator.graphNodeId,label:e.originator.displayName,kind:"originator",status:t.originatorSoloApprovalBlocked?"warning":"healthy",meta:`Field Originator (${e.voltageClass})`,x:84,y:150},{id:e.substationGraphNodeId,label:`${e.jiraIssueKey} \xB7 ${e.voltageClass}`,kind:"order",status:n,meta:e.substationName.slice(0,24),x:322,y:150},{id:e.nercCip.baselinePageId,label:e.nercCip.relayModel.split(" ")[0]+" BES Relay",kind:"asset",status:o,meta:`CIP-010 ${e.nercCip.daysRemainingIn35DayPatchWindow}d / ${e.nercCip.openCriticalCveCount} CVE`,x:554,y:84},{id:e.loto.procedurePageId,label:`LOTO & ${e.contingency.feederId}`,kind:"loto",status:r,meta:`${e.loto.activeCrewLotoTags} tag(s) \xB7 ${e.contingency.pctRatedLoad.toFixed(1)}% N-1`,x:554,y:216},{id:e.protectionEngineer.graphNodeId,label:e.protectionEngineer.displayName,kind:"approver",status:e.protectionEngineer.signedOff?"healthy":"blocked",meta:`Protection \xB7 ${e.protectionEngineer.signedOff?"Signed":"Pending"}`,x:804,y:54},{id:e.systemOperator.graphNodeId,label:e.systemOperator.displayName,kind:"approver",status:e.systemOperator.signedOff?"healthy":"warning",meta:`Sys Operator \xB7 ${e.systemOperator.signedOff?"Signed":"Pending"}`,x:804,y:150},{id:e.safetyOfficer.graphNodeId,label:e.safetyOfficer.displayName,kind:"approver",status:e.safetyOfficer.signedOff?"healthy":"blocked",meta:`Safety Officer \xB7 ${e.safetyOfficer.signedOff?"Signed":"Pending"}`,x:804,y:246}],f=[{from:e.originator.graphNodeId,to:e.substationGraphNodeId,label:t.originatorSoloApprovalBlocked?"Solo Guard":"Initiates",status:t.originatorSoloApprovalBlocked?"warning":"healthy"},{from:e.substationGraphNodeId,to:e.nercCip.baselinePageId,label:e.nercCip.nercCip010BaselineVerified?"CIP-010 Verified":"Patch Due",status:o},{from:e.substationGraphNodeId,to:e.loto.procedurePageId,label:e.loto.activeCrewLotoTags>0?"LOTO Hold":"Isolated",status:r},{from:e.nercCip.baselinePageId,to:e.protectionEngineer.graphNodeId,label:"Relay Gate",status:e.protectionEngineer.signedOff?"healthy":"blocked"},{from:e.nercCip.baselinePageId,to:e.systemOperator.graphNodeId,label:"N-1 / ISO",status:e.systemOperator.signedOff?"healthy":"warning"},{from:e.loto.procedurePageId,to:e.systemOperator.graphNodeId,label:"SCADA RTU",status:e.scada.unacknowledgedBreakerAlarms===0?"healthy":"warning"},{from:e.loto.procedurePageId,to:e.safetyOfficer.graphNodeId,label:"LOTO Signoff",status:e.safetyOfficer.signedOff?"healthy":"blocked"}];return{orderId:e.orderId,isAcyclic:!xe(d,f),nodes:d,edges:f,pendingQuorumRoles:a,activeLotoTags:e.loto.activeCrewLotoTags,quorumSatisfied:t.quorumSatisfied}}function ie(e,t,a){if(e==="audit-switching-order"){let s=F(a.orders,typeof t.orderOrIssueKey=="string"?t.orderOrIssueKey:void 0),g=a.ledgers[s.orderId]??[],u=R(s,g),m=_(s,u);return{ok:!0,tool:e,summary:`${s.jiraIssueKey} (${s.substationName}) scored ${u.overallScore}/100 -> ${u.verdict} (${u.blockerCount} blocker(s), ${s.loto.activeCrewLotoTags} active LOTO tag(s), N-1 ${s.contingency.pctRatedLoad.toFixed(1)}%).`,reasoningTrace:[`1. Loaded substation switching order ${s.orderId} (${s.jiraIssueKey}) for ${s.substationName} (${s.voltageClass}).`,`2. Audited NERC CIP-007/010 relay baseline (${s.nercCip.relayModel}, ${s.nercCip.daysRemainingIn35DayPatchWindow}d patch window) on ${s.nercCip.baselinePageId}.`,`3. Simulated N-1 feeder contingency on ${s.contingency.feederId}: ${s.contingency.pctRatedLoad.toFixed(1)}% rated load vs ${s.contingency.maxContinuousPct}% cap.`,`4. Verified SCADA RTU ${s.scada.rtuId} (${s.scada.unacknowledgedBreakerAlarms} alarm(s)) and LOTO isolation (${s.loto.activeCrewLotoTags} active tag(s)) on ${s.loto.procedurePageId}.`,`5. Checked Teamwork Graph dispatch quorum across Protection, System Operator, and Safety Officer plus ${g.length} SHA-256 ledger entries.`],citations:{jiraKeys:[s.jiraIssueKey],confluenceIds:[s.nercCip.baselinePageId,s.loto.procedurePageId],teamworkGraphNodes:[s.substationGraphNodeId,s.originator.graphNodeId,s.protectionEngineer.graphNodeId,s.systemOperator.graphNodeId,s.safetyOfficer.graphNodeId]},data:{order:s,evaluation:u,topology:m}}}if(e==="simulate-grid-outage-plan"){let s=F(a.orders,typeof t.orderOrIssueKey=="string"?t.orderOrIssueKey:void 0),g=a.ledgers[s.orderId]??[],u={applyRelayBaselinePatch:!!t.applyRelayBaselinePatch,transferFeederToTieBreaker:!!t.transferFeederToTieBreaker,restoreScadaAndAckAlarms:!!t.restoreScadaAndAckAlarms,clearLotoTagsAndGrounds:!!t.clearLotoTagsAndGrounds,shiftOutageOffPeakWindow:!!t.shiftOutageOffPeakWindow,grantDispatchQuorum:!!t.grantDispatchQuorum},m=W(s,u,g);return{ok:!0,tool:e,summary:`What-If outage plan for ${s.jiraIssueKey}: ${m.baseline.overallScore}/100 (${m.baseline.verdict}) -> ${m.simulated.overallScore}/100 (${m.simulated.verdict}), delta ${m.scoreDelta>=0?"+":""}${m.scoreDelta}.`,reasoningTrace:[`1. Cloned switching order ${s.orderId} (${s.substationName}) non-destructively without mutating Forge KVS.`,`2. Applied ${m.appliedActions.length} engineering mitigation(s): ${m.appliedActions.join("; ")||"Baseline inspection only"}.`,`3. Re-computed NERC CIP-007/010, N-1 thermal contingency (${m.simulatedOrder.contingency.pctRatedLoad.toFixed(1)}%), and LOTO tags (${m.simulatedOrder.loto.activeCrewLotoTags}).`,`4. Newly cleared gates: ${m.newlyPassedGates.join(", ")||"None"}.`,`5. Projected dispatch verdict: ${m.simulated.verdict} (${m.simulated.overallScore}/100).`],citations:{jiraKeys:[s.jiraIssueKey],confluenceIds:[s.nercCip.baselinePageId,s.loto.procedurePageId],teamworkGraphNodes:[s.substationGraphNodeId,s.protectionEngineer.graphNodeId,s.systemOperator.graphNodeId,s.safetyOfficer.graphNodeId]},data:m}}if(e==="inspect-nerc-cip-radar"){let s=typeof t.projectOrRegionKey=="string"?t.projectOrRegionKey.trim().toUpperCase():"GRID",g=typeof t.verdictFilter=="string"?t.verdictFilter.trim().toUpperCase():void 0,u=Math.min(25,Math.max(1,typeof t.maxRecords=="number"?Math.round(t.maxRecords):10)),m=a.orders.filter(p=>!s||s==="GRID"||s==="ALL"?!0:p.projectKey.toUpperCase()===s||p.voltageClass.toUpperCase().includes(s)||p.isoWindow.isoRegion.toUpperCase().includes(s)||p.substationName.toUpperCase().includes(s)).map(p=>{let h=a.ledgers[p.orderId]??[],w=R(p,h);return{orderId:p.orderId,jiraIssueKey:p.jiraIssueKey,substationName:p.substationName,voltageClass:p.voltageClass,isoRegion:p.isoWindow.isoRegion,verdict:w.verdict,overallScore:w.overallScore,daysRemainingIn35DayPatchWindow:p.nercCip.daysRemainingIn35DayPatchWindow,pctRatedLoad:p.contingency.pctRatedLoad,activeCrewLotoTags:p.loto.activeCrewLotoTags,isoReserveSlackMw:p.isoWindow.isoReserveSlackMw,blockerCount:w.blockerCount}}).filter(p=>g?p.verdict===g:!0).sort((p,h)=>p.daysRemainingIn35DayPatchWindow-h.daysRemainingIn35DayPatchWindow||h.pctRatedLoad-p.pctRatedLoad).slice(0,u),v=m.filter(p=>p.verdict==="ENERGIZE_BLOCKED").length;return{ok:!0,tool:e,summary:`NERC CIP & Thermal Radar returned ${m.length} switching order(s) for ${s} (${v} ENERGIZE_BLOCKED).`,reasoningTrace:[`1. Queried GridGuard switching orders matching scope "${s}".`,"2. Evaluated NERC CIP-007 35-day patch windows, N-1 contingency thermal load, and active LOTO crew tags.",`3. Filtered by verdict: ${g??"ALL"}.`,"4. Sorted by NERC CIP patch deadline urgency and highest N-1 thermal loading.",`5. Identified ${v} order(s) currently ENERGIZE_BLOCKED requiring engineering mitigation.`],citations:{jiraKeys:m.map(p=>p.jiraIssueKey),confluenceIds:a.orders.map(p=>p.nercCip.baselinePageId),teamworkGraphNodes:a.orders.map(p=>p.substationGraphNodeId)},data:{scope:s,blockedCount:v,orders:m}}}let n=F(a.orders,typeof t.orderOrIssueKey=="string"?t.orderOrIssueKey:void 0),o=a.ledgers[n.orderId]??[],r=R(n,o),d=typeof t.verdict=="string"?t.verdict.trim().toUpperCase():"HOLD_REVIEW",f=pe(n,r,o,{verdict:d,approverId:String(t.approverId??""),approverName:String(t.approverName??""),approverRole:typeof t.approverRole=="string"?t.approverRole:"Protection Engineer",rationale:String(t.rationale??""),timestampIso:a.nowIso});if(!f.ok)return{ok:!1,tool:e,error:f.error,summary:`Dispatch clearance rejected for ${n.jiraIssueKey}: ${f.error}`,reasoningTrace:[`1. Loaded switching order ${n.orderId} (${n.jiraIssueKey}).`,`2. Verified existing SHA-256 ledger (${o.length} entries).`,"3. Enforced Anti-Originator Self-Approval Guard and LOTO/N-1 physical interlocks.",`4. Rejected dispatch clearance request: ${f.error}`,"5. Preserved ledger state unchanged."],citations:{jiraKeys:[n.jiraIssueKey],confluenceIds:[n.nercCip.baselinePageId,n.loto.procedurePageId],teamworkGraphNodes:[n.substationGraphNodeId,n.originator.graphNodeId]},data:{verification:f.verification}};a.ledgers[n.orderId]=f.ledger;let c=f.ledger[f.ledger.length-1];return{ok:!0,tool:e,summary:`Recorded SHA-256 dispatch clearance #${c.seq} (${c.verdict}) on ${n.jiraIssueKey} by ${c.approverName}.`,reasoningTrace:[`1. Loaded switching order ${n.orderId} (${n.jiraIssueKey}).`,`2. Confirmed approver ${c.approverName} (${c.approverRole}) is independent from Field Originator ${n.originator.displayName}.`,"3. Validated LOTO isolation, N-1 thermal margin, and control-room quorum preconditions.",`4. Computed FIPS 180-4 SHA-256 digest ${c.entryHash.slice(0,16)}... chained to ${c.prevHash.slice(0,16)}...`,"5. Appended dispatch clearance entry to ledger."],citations:{jiraKeys:[n.jiraIssueKey],confluenceIds:[n.nercCip.baselinePageId,n.loto.procedurePageId],teamworkGraphNodes:[n.substationGraphNodeId,n.protectionEngineer.graphNodeId,n.systemOperator.graphNodeId,n.safetyOfficer.graphNodeId]},data:{entry:c,verification:f.verification}}}var se=class{constructor(){oe(this,"orders",ue());oe(this,"ledgers",ye(this.orders))}getWorkspaceState(t){let a=F(this.orders,t??"GRID-401"),n={},o={},r={};for(let d of this.orders){let f=this.ledgers[d.orderId]??[],c=R(d,f);n[d.orderId]=c,o[d.orderId]=_(d,c),r[d.orderId]=P(f)}return{mode:"standalone-demo",activeOrderId:a.orderId,activeIssueKey:null,activeProjectKey:null,orders:this.orders,evaluations:n,topologies:o,ledgers:this.ledgers,ledgerVerifications:r}}},re=null;function Ee(){let e=globalThis;return!!(e.__bridge&&e.__bridge.callBridge)}async function he(){return re||(re=import("./out-FIMHHOLS.js")),re}var U=new se,G=null;async function q(){if(G!==null)return G;try{if(!Ee())return G=!1,!1;let e=await he(),t=await Promise.race([e.view.getContext(),new Promise(a=>setTimeout(()=>a(null),650))]);G=!!(t&&typeof t=="object")}catch{G=!1}return G}async function z(e,t){let n=await(await he()).invoke(e,t);return n&&typeof n=="object"&&"body"in n?n.body:n}async function V(e){if(await q())try{return await z("getWorkspaceState",{orderOrIssueKey:e})}catch{}return U.getWorkspaceState(e)}async function we(e,t){if(await q())try{return await z("simulateOutagePlan",{orderOrIssueKey:e,simulation:t})}catch{}let n=F(U.orders,e),o=U.ledgers[n.orderId]??[];return W(n,t,o)}async function ve(e,t){if(await q())try{return await z("runMcpTool",{tool:e,args:t})}catch{}return ie(e,t,{orders:U.orders,ledgers:U.ledgers,nowIso:new Date().toISOString()})}async function Ie(e){if(await q())try{return await z("recordClearance",e)}catch{}let a=F(U.orders,e.orderOrIssueKey),n=ie("record-dispatch-clearance",{orderOrIssueKey:a.orderId,verdict:e.verdict,approverId:e.approverId,approverName:e.approverName,approverRole:e.approverRole??"Protection Engineer",rationale:e.rationale},{orders:U.orders,ledgers:U.ledgers,nowIso:new Date().toISOString()}),o=U.ledgers[a.orderId]??[];return{ok:n.ok,error:n.error,ledger:o,verification:P(o)}}async function le(e){if(await q())try{return await z("exportSwitchingPacket",{orderOrIssueKey:e})}catch{}let a=F(U.orders,e),n=U.ledgers[a.orderId]??[],o=R(a,n),r=_(a,o);return{orderId:a.orderId,markdown:me(a,o,r,n),adf:ge(a,o,r,n)}}var i={workspace:null,activeTab:"gates",selectedOrderId:"GRID-401",simInput:{},simResult:null,radarFilter:"ALL",mcpTool:"audit-switching-order",mcpResult:null,approverId:"usr-prot-amara",signoffVerdict:"CLEARED_TO_SWITCH",signoffRationale:"Verified CIP-007/010 relay baseline hash, N-1 feeder thermal margin below 92%, dual SCADA paths online, and zero active LOTO tags.",signoffPostJira:!1,signoffFeedback:null,tamperDrillActive:!1,tamperedLedger:null,exportedFormat:null,exportedText:""};function l(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function I(e){return`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{bolt:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',check:'<path d="M20 6 9 17l-5-5"/>',alert:'<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/>',x:'<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',terminal:'<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',gauge:'<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'}[e]}</svg>`}function Q(e){let t=I(e==="PASS"?"check":e==="WARN"?"alert":"x");return`<span class="verdict-pill status-${e}">${t}<span>${e}</span></span>`}function Ue(e){return e==="CLEARED_TO_SWITCH"?"Cleared to switch":e==="HOLD_REVIEW"?"Hold review":"Energize blocked"}function J(e){let t=I(e==="CLEARED_TO_SWITCH"?"check":e==="HOLD_REVIEW"?"alert":"x");return`<span class="verdict-pill verdict-${e}">${t}<span>${Ue(e)}</span></span>`}function $e(e){return I(e==="NERC_CIP_PATCH"?"shield":e==="N1_THERMAL_MARGIN"?"gauge":e==="SCADA_RTU_INTEGRITY"?"activity":e==="LOTO_CREW_ISOLATION"?"lock":e==="ISO_OUTAGE_WINDOW"?"clock":"users")}function be(){if(!i.workspace)return null;let e=i.workspace.orders.find(o=>o.orderId===i.selectedOrderId)??i.workspace.orders[0],t=i.workspace.evaluations[e.orderId],a=i.workspace.topologies[e.orderId],n=i.workspace.ledgers[e.orderId]??[];return{order:e,evaluation:t,topology:a,ledger:n}}function Le(e){let t=new Map(e.nodes.map(r=>[r.id,r])),a={healthy:{stroke:"#047857",fill:"#ECFDF5",text:"#065F46"},warning:{stroke:"#B45309",fill:"#FFFBEB",text:"#92400E"},blocked:{stroke:"#B91C1C",fill:"#FEF2F2",text:"#991B1B"}},n=e.edges.map(r=>{let d=t.get(r.from),f=t.get(r.to);if(!d||!f)return"";let c=d.x+80,s=d.y,g=f.x-80,u=f.y,m=Math.round((c+g)/2),v=Math.round((s+u)/2),p=a[r.status].stroke,h=Math.max(52,r.label.length*5.6+10);return`
        <path d="M ${c} ${s} C ${m} ${s}, ${m} ${u}, ${g} ${u}" fill="none" stroke="${p}" stroke-width="1.6" stroke-dasharray="${r.status==="blocked"?"4 3":"none"}" marker-end="url(#arrow-${r.status})" />
        <rect x="${m-h/2}" y="${v-15}" width="${h}" height="15" rx="4" fill="#F8FAFC" />
        <text x="${m}" y="${v-4}" text-anchor="middle" font-size="9.5" fill="#475569" font-family="IBM Plex Sans, sans-serif">${l(r.label)}</text>
      `}).join(""),o=e.nodes.map(r=>{let d=a[r.status];return`
        <g transform="translate(${r.x-80}, ${r.y-26})">
          <rect width="160" height="52" rx="10" fill="${d.fill}" stroke="${d.stroke}" stroke-width="1.4" />
          <text x="10" y="21" font-size="11.5" font-weight="600" fill="#0F172A" font-family="IBM Plex Sans, sans-serif">${l(r.label)}</text>
          <text x="10" y="38" font-size="10" fill="${d.text}" font-family="IBM Plex Mono, monospace">${l(r.meta)}</text>
        </g>
      `}).join("");return`
    <svg viewBox="0 0 900 300" role="img" aria-label="Teamwork Graph substation bus, BES relay, LOTO crew and dispatch quorum topology">
      <defs>
        <marker id="arrow-healthy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#047857" />
        </marker>
        <marker id="arrow-warning" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
        </marker>
        <marker id="arrow-blocked" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
        </marker>
      </defs>
      ${n}
      ${o}
    </svg>
  `}function Re(e,t,a){let n=i.simResult??W(e,i.simInput,a),o=t.lotoHazardActive||t.thermalOverloadRisk||t.nercPatchOverdue?"clock-banner is-breach":t.verdict==="CLEARED_TO_SWITCH"?"clock-banner is-safe":"clock-banner",r=t.gates.map(s=>`
      <div class="gate-card">
        <div class="gate-head">
          <div class="gate-title-wrap">
            <span class="gate-icon">${$e(s.key)}</span>
            <span class="gate-name">${l(s.label)}</span>
          </div>
          <div class="gate-score-group">
            <span class="gate-score tabular mono">${s.score}/${s.maxScore}</span>
            ${Q(s.status)}
          </div>
        </div>
        <p class="gate-summary">${l(s.summary)}</p>
        <div class="gate-metrics-row">
          ${s.metrics.map(g=>`<span class="metric-chip tabular">${l(g)}</span>`).join("")}
        </div>
        ${s.blockers.length>0?`<div class="blocker-note">${l(s.blockers.join(" "))}</div>`:""}
      </div>
    `).join(""),d=e.loto.crewTags.map(s=>`
      <tr>
        <td><strong class="mono">${l(s.tagId)}</strong></td>
        <td>${l(s.holderName)}</td>
        <td>${l(s.equipment)}</td>
        <td>${s.cleared?Q("PASS"):Q("FAIL")}</td>
      </tr>
    `).join(""),f=Math.min(100,n.simulatedOrder.contingency.pctRatedLoad),c=f>n.simulatedOrder.contingency.maxContinuousPct?"#B91C1C":f>=85?"#B45309":"#047857";return`
    <div class="workspace-grid">
      <div class="stack-col">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">6-Gate Substation Switching &amp; LOTO Sheet</h2>
              <p class="panel-subtitle">${l(e.substationName)} (${l(e.busName)}) \u2014 ${l(e.summary)}</p>
            </div>
            ${J(t.verdict)}
          </div>

          <div class="${o}">
            <div>
              <strong>Physical &amp; Cyber Interlock Telemetry</strong>
              <div class="clock-metrics tabular">
                <span>CIP Window: <strong>${e.nercCip.daysRemainingIn35DayPatchWindow}d</strong></span>
                <span>N-1 Load: <strong>${e.contingency.pctRatedLoad.toFixed(1)}%</strong> / ${e.contingency.maxContinuousPct}%</span>
                <span>LOTO Tags: <strong>${e.loto.activeCrewLotoTags}</strong></span>
                <span>ISO Slack: <strong>${e.isoWindow.isoReserveSlackMw} MW</strong></span>
              </div>
            </div>
            <span class="mono">${l(e.nercCip.baselinePageId)} \xB7 ${l(e.loto.procedurePageId)}</span>
          </div>

          <div class="gate-list">${r}</div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">LOTO Field Crew Tag &amp; Isolation Schedule</h2>
              <p class="panel-subtitle">Confluence Procedure ${l(e.loto.procedurePageId)} \u2014 Lead: ${l(e.loto.crewLeadName)}</p>
            </div>
            <span class="env-tag">${e.loto.groundSwitchesApplied?"Grounds Applied":"Grounds Missing"}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tag ID</th>
                  <th>Crew Holder</th>
                  <th>Isolated Equipment</th>
                  <th>Clearance</th>
                </tr>
              </thead>
              <tbody>${d}</tbody>
            </table>
          </div>
        </section>
      </div>

      <div class="stack-col">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">What-If Switching &amp; Contingency Simulator</h2>
              <p class="panel-subtitle">Non-destructive grid modeling before releasing re-energization</p>
            </div>
          </div>

          <div class="sim-delta-card">
            <div class="sim-scores">
              <div>
                <div class="kpi-label">Simulated readiness score</div>
                <div class="sim-arrow tabular">
                  ${n.baseline.overallScore}/100 &rarr; ${n.simulated.overallScore}/100
                  <span class="mono">(${n.scoreDelta>=0?"+":""}${n.scoreDelta})</span>
                </div>
              </div>
              ${J(n.simulated.verdict)}
            </div>

            <div class="thermal-bar-wrap">
              <div class="thermal-bar-head tabular">
                <span>Simulated N-1 thermal load (${l(n.simulatedOrder.contingency.feederId)})</span>
                <span class="mono">${n.simulatedOrder.contingency.pctRatedLoad.toFixed(1)}% / ${n.simulatedOrder.contingency.maxContinuousPct}% max</span>
              </div>
              <div class="thermal-track">
                <div class="thermal-fill" style="width: ${f}%; background-color: ${c};"></div>
              </div>
            </div>

            <div class="kpi-meta" style="margin-top: 8px;">
              ${n.newlyPassedGates.length>0?`Newly cleared gates: ${l(n.newlyPassedGates.join(", "))}`:"Toggle engineering mitigations below to clear blocking substation gates."}
            </div>
          </div>

          <div class="sim-controls">
            <label class="toggle-row">
              <span>
                <span class="toggle-label">Apply CIP-007/010 relay firmware baseline patch</span>
                <span class="toggle-hint">Aligns ${l(e.nercCip.relayModel)} hash &amp; resets 35d window (+28d)</span>
              </span>
              <input type="checkbox" id="sim-patch" ${i.simInput.applyRelayBaselinePatch?"checked":""} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Transfer feeder load to spare tie-breaker</span>
                <span class="toggle-hint">Shifts ${l(e.contingency.feederId)} onto ${l(e.contingency.tieBreakerId)} (-15% N-1)</span>
              </span>
              <input type="checkbox" id="sim-tie" ${i.simInput.transferFeederToTieBreaker?"checked":""} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Restore dual SCADA paths &amp; clear breaker alarms</span>
                <span class="toggle-hint">Recovers DNP3 + IEC-61850 channels on ${l(e.scada.rtuId)}</span>
              </span>
              <input type="checkbox" id="sim-scada" ${i.simInput.restoreScadaAndAckAlarms?"checked":""} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Reconcile LOTO crew tags &amp; verify ground switches</span>
                <span class="toggle-hint">Opens disconnects, applies protective grounds, clears active tags</span>
              </span>
              <input type="checkbox" id="sim-loto" ${i.simInput.clearLotoTagsAndGrounds?"checked":""} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Shift outage window off ISO peak load</span>
                <span class="toggle-hint">Adds +45 MW ${l(e.isoWindow.isoRegion)} reserve slack &amp; clears bus overlap</span>
              </span>
              <input type="checkbox" id="sim-iso" ${i.simInput.shiftOutageOffPeakWindow?"checked":""} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Grant Protection + Operator + Safety quorum</span>
                <span class="toggle-hint">Independent 3-role control-room dispatch signoff</span>
              </span>
              <input type="checkbox" id="sim-quorum" ${i.simInput.grantDispatchQuorum?"checked":""} />
            </label>
          </div>

          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btn-sim-all">Apply full remediation</button>
            <button type="button" class="btn" id="btn-sim-reset">Reset simulation</button>
          </div>
        </section>
      </div>
    </div>
  `}function Ae(e,t,a,n){let o=i.tamperDrillActive?i.tamperedLedger??n:n,r=P(o),d=[{id:e.protectionEngineer.accountId,label:`${e.protectionEngineer.displayName} (${e.protectionEngineer.role})`},{id:e.systemOperator.accountId,label:`${e.systemOperator.displayName} (${e.systemOperator.role})`},{id:e.safetyOfficer.accountId,label:`${e.safetyOfficer.displayName} (${e.safetyOfficer.role})`},{id:e.originator.accountId,label:`${e.originator.displayName} (${e.originator.role} \u2014 Blocked Self-Approval)`}],f=o.length===0?'<p class="panel-subtitle">No dispatch clearance entries recorded yet for this work order.</p>':o.map(c=>`
          <div class="ledger-entry">
            <div class="ledger-head">
              <div>
                <strong>#${c.seq} ${l(c.approverName)}</strong>
                <span class="env-tag">${l(c.approverRole)}</span>
              </div>
              ${J(c.verdict)}
            </div>
            <p class="gate-summary">${l(c.rationale)}</p>
            <div class="hash-line mono">
              Score: ${c.readinessScore}/100 | Prev: ${c.prevHash.slice(0,14)}... | Hash: ${c.entryHash.slice(0,20)}...
            </div>
          </div>
        `).join("");return`
    <div class="stack-col" style="margin-top: 16px;">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Teamwork Graph Substation Bus, BES Asset &amp; Dispatch Quorum</h2>
            <p class="panel-subtitle">Cycle-free dependency graph (${a.isAcyclic?"Acyclic DAG verified":"Cycle detected"}) linking Field Originator, BES Relay, LOTO Crew &amp; Control-Room Signoffs</p>
          </div>
          <span class="env-tag">${a.quorumSatisfied?"3/3 Dispatch Quorum Complete":`Pending: ${a.pendingQuorumRoles.join(", ")||"None"}`}</span>
        </div>
        <div class="topology-wrap">${Le(a)}</div>
      </section>

      <div class="workspace-grid" style="margin-top: 0;">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Record Control-Room Dispatch Clearance</h2>
              <p class="panel-subtitle">Enforces Anti-Originator Self-Approval Guard &amp; physical LOTO/N-1 interlocks</p>
            </div>
            <span class="mono">${l(e.jiraIssueKey)}</span>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="signoff-approver">Approver identity</label>
              <select id="signoff-approver">
                ${d.map(c=>`<option value="${l(c.id)}" ${i.approverId===c.id?"selected":""}>${l(c.label)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="signoff-verdict">Clearance verdict</label>
              <select id="signoff-verdict">
                <option value="CLEARED_TO_SWITCH" ${i.signoffVerdict==="CLEARED_TO_SWITCH"?"selected":""}>CLEARED_TO_SWITCH</option>
                <option value="HOLD_REVIEW" ${i.signoffVerdict==="HOLD_REVIEW"?"selected":""}>HOLD_REVIEW</option>
                <option value="ENERGIZE_BLOCKED" ${i.signoffVerdict==="ENERGIZE_BLOCKED"?"selected":""}>ENERGIZE_BLOCKED</option>
              </select>
            </div>

            <div class="field-group is-full">
              <label class="field-label" for="signoff-rationale">Verification rationale (CIP hash, N-1 MVA, LOTO tags)</label>
              <textarea id="signoff-rationale" rows="3">${l(i.signoffRationale)}</textarea>
            </div>
          </div>

          <label class="toggle-row" style="margin-top: 12px;">
            <span>
              <span class="toggle-label">Post Jira ADF v1 switching packet comment</span>
              <span class="toggle-hint">Appends structured clearance summary to ${l(e.jiraIssueKey)} when inside Jira</span>
            </span>
            <input type="checkbox" id="signoff-jira-comment" ${i.signoffPostJira?"checked":""} />
          </label>

          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btn-submit-signoff">Append SHA-256 clearance</button>
            <button type="button" class="btn" id="btn-export-md">Export Markdown packet</button>
            <button type="button" class="btn" id="btn-export-adf">Export Jira ADF v1 JSON</button>
          </div>

          ${i.signoffFeedback?`<div class="feedback-banner ${i.signoffFeedback.ok?"is-ok":"is-error"}">${l(i.signoffFeedback.text)}</div>`:""}
          ${i.exportedFormat?`<pre class="code-export">${l(i.exportedText)}</pre>`:""}
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">FIPS 180-4 SHA-256 Dispatch Ledger</h2>
              <p class="panel-subtitle">${l(r.message)}</p>
            </div>
            ${r.valid?Q("PASS"):Q("FAIL")}
          </div>

          <div class="btn-row" style="margin-top: 0;">
            ${i.tamperDrillActive?'<button type="button" class="btn btn-primary" id="btn-restore-ledger">Restore verified ledger</button>':'<button type="button" class="btn btn-danger" id="btn-tamper-drill">Run tamper detection drill</button>'}
          </div>

          <div class="ledger-list">${f}</div>
          <div class="hash-line mono" style="margin-top: 12px;">
            Evaluation score: ${t.overallScore}/100 | Chain head: ${r.latestHash}
          </div>
        </section>
      </div>
    </div>
  `}function De(e){if(!i.workspace)return"";let a=i.workspace.orders.map(o=>{let r=i.workspace.evaluations[o.orderId];return{order:o,ev:r}}).filter(o=>i.radarFilter==="ALL"?!0:o.ev.verdict===i.radarFilter).sort((o,r)=>o.order.nercCip.daysRemainingIn35DayPatchWindow-r.order.nercCip.daysRemainingIn35DayPatchWindow||r.order.contingency.pctRatedLoad-o.order.contingency.pctRatedLoad).map(({order:o,ev:r})=>`
      <tr>
        <td>
          <strong class="mono">${l(o.jiraIssueKey)}</strong>
          <div class="panel-subtitle">${l(o.voltageClass)} \xB7 ${l(o.isoWindow.isoRegion)}</div>
        </td>
        <td>
          <strong>${l(o.substationName)}</strong>
          <div class="panel-subtitle">${l(o.nercCip.relayModel)}</div>
        </td>
        <td class="tabular mono">${o.nercCip.daysRemainingIn35DayPatchWindow}d (${o.nercCip.openCriticalCveCount} CVE)</td>
        <td class="tabular mono">${o.contingency.pctRatedLoad.toFixed(1)}%</td>
        <td class="tabular mono">${o.loto.activeCrewLotoTags}</td>
        <td>${J(r.verdict)}</td>
        <td>
          <button type="button" class="btn" data-open-order="${l(o.orderId)}">Inspect</button>
        </td>
      </tr>
    `).join(""),n=i.mcpResult?`
      <div class="feedback-banner ${i.mcpResult.ok?"is-ok":"is-error"}">
        <strong>${l(i.mcpResult.tool)}</strong>: ${l(i.mcpResult.summary)}
      </div>
      <ol class="trace-list">
        ${i.mcpResult.reasoningTrace.map(o=>`<li>${l(o)}</li>`).join("")}
      </ol>
      <div class="citations-row">
        ${i.mcpResult.citations.jiraKeys.map(o=>`<span class="metric-chip mono">Jira: ${l(o)}</span>`).join("")}
        ${i.mcpResult.citations.confluenceIds.slice(0,4).map(o=>`<span class="metric-chip mono">Confluence: ${l(o)}</span>`).join("")}
        ${i.mcpResult.citations.teamworkGraphNodes.slice(0,4).map(o=>`<span class="metric-chip mono">${l(o)}</span>`).join("")}
      </div>
      <pre class="code-export">${l(JSON.stringify(i.mcpResult.data,null,2))}</pre>
    `:'<p class="panel-subtitle" style="margin-top: 10px;">Select a GridGuard MCP tool and click Run tool call to inspect live Rovo reasoning traces and Atlassian citations.</p>';return`
    <div class="stack-col" style="margin-top: 16px;">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Substation NERC CIP-007 &amp; N-1 Contingency Radar</h2>
            <p class="panel-subtitle">Prioritized by 35-day BES relay patch window urgency and N-1 thermal load percentage</p>
          </div>
          <div class="select-group">
            <label class="select-label" for="radar-filter">Verdict</label>
            <select id="radar-filter">
              <option value="ALL" ${i.radarFilter==="ALL"?"selected":""}>All orders</option>
              <option value="ENERGIZE_BLOCKED" ${i.radarFilter==="ENERGIZE_BLOCKED"?"selected":""}>Energize blocked</option>
              <option value="HOLD_REVIEW" ${i.radarFilter==="HOLD_REVIEW"?"selected":""}>Hold review</option>
              <option value="CLEARED_TO_SWITCH" ${i.radarFilter==="CLEARED_TO_SWITCH"?"selected":""}>Cleared to switch</option>
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Substation &amp; BES Relay</th>
                <th>CIP 35d Window</th>
                <th>N-1 Load</th>
                <th>LOTO Tags</th>
                <th>Verdict</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>${a}</tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">GridGuard Rovo &amp; MCP Server Workbench</h2>
            <p class="panel-subtitle">Invoke Forge rovo:mcp actions directly against active order ${l(e.jiraIssueKey)}</p>
          </div>
          <span class="env-tag">rovo:mcp \xB7 4 actions</span>
        </div>

        <div class="topbar-controls">
          <div class="select-group">
            <label class="select-label" for="mcp-tool-select">MCP Tool</label>
            <select id="mcp-tool-select">
              <option value="audit-switching-order" ${i.mcpTool==="audit-switching-order"?"selected":""}>audit-switching-order</option>
              <option value="simulate-grid-outage-plan" ${i.mcpTool==="simulate-grid-outage-plan"?"selected":""}>simulate-grid-outage-plan</option>
              <option value="inspect-nerc-cip-radar" ${i.mcpTool==="inspect-nerc-cip-radar"?"selected":""}>inspect-nerc-cip-radar</option>
              <option value="record-dispatch-clearance" ${i.mcpTool==="record-dispatch-clearance"?"selected":""}>record-dispatch-clearance</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary" id="btn-run-mcp">Run tool call</button>
        </div>

        ${n}
      </section>
    </div>
  `}function C(){let e=document.getElementById("app");if(!e)return;let t=be();if(!t||!i.workspace){e.innerHTML='<div class="app-shell"><div class="panel">Loading GridGuard substation control desk...</div></div>';return}let{order:a,evaluation:n,topology:o,ledger:r}=t,d=n.verdict==="CLEARED_TO_SWITCH"?"is-pass":n.verdict==="HOLD_REVIEW"?"is-warn":"is-danger",f=a.contingency.pctRatedLoad>a.contingency.maxContinuousPct?"is-danger":a.contingency.pctRatedLoad>=85?"is-warn":"is-pass",c=a.loto.activeCrewLotoTags>0?"is-danger":"is-pass";e.innerHTML=`
    <div class="app-shell">
      <header class="topbar">
        <div class="brand-group">
          <div class="brand-mark">${I("bolt")}</div>
          <div>
            <h1 class="brand-title">GridGuard Energy \u2014 Substation NERC CIP &amp; Switching Control Desk</h1>
            <p class="brand-subtitle">NERC CIP-007/010 relay patching, N-1 thermal contingency, LOTO crew isolation &amp; Teamwork Graph quorum</p>
          </div>
        </div>

        <div class="topbar-controls">
          <div class="select-group">
            <label class="select-label" for="order-selector">Work order</label>
            <select id="order-selector">
              ${i.workspace.orders.map(s=>`<option value="${l(s.orderId)}" ${s.orderId===a.orderId?"selected":""}>${l(s.jiraIssueKey)} \xB7 ${l(s.substationName)} (${l(s.voltageClass)})</option>`).join("")}
            </select>
          </div>
          <span class="env-tag">${i.workspace.mode==="forge-live"?"Forge Live":"Standalone Preview"}</span>
          ${J(n.verdict)}
        </div>
      </header>

      <section class="kpi-strip" aria-label="Substation readiness metrics">
        <div class="kpi-card">
          <span class="kpi-label">Switching readiness score</span>
          <span class="kpi-value tabular ${d}">${n.overallScore}/100</span>
          <span class="kpi-meta">${n.blockerCount} blocker(s) \xB7 ${n.warningCount} warning(s)</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">N-1 feeder thermal load</span>
          <span class="kpi-value tabular ${f}">${a.contingency.pctRatedLoad.toFixed(1)}%</span>
          <span class="kpi-meta">${l(a.contingency.feederId)} (${a.contingency.mvaFlow}/${a.contingency.mvaLimit} MVA)</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Active LOTO crew tags</span>
          <span class="kpi-value tabular ${c}">${a.loto.activeCrewLotoTags}</span>
          <span class="kpi-meta">Grounds ${a.loto.groundSwitchesApplied?"applied":"missing"} \xB7 Lead ${l(a.loto.crewLeadName)}</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">CIP-007 patch &amp; ISO reserve</span>
          <span class="kpi-value tabular">${a.nercCip.daysRemainingIn35DayPatchWindow}d \xB7 ${a.isoWindow.isoReserveSlackMw} MW</span>
          <span class="kpi-meta">${l(a.nercCip.besImpactLevel)} BES \xB7 ${l(a.isoWindow.isoRegion)}</span>
        </div>
      </section>

      <nav class="tab-bar" aria-label="Workspace sections">
        <button type="button" class="tab-btn ${i.activeTab==="gates"?"is-active":""}" data-tab="gates">
          ${I("shield")}
          <span>Switching &amp; Simulator</span>
        </button>
        <button type="button" class="tab-btn ${i.activeTab==="quorum"?"is-active":""}" data-tab="quorum">
          ${I("users")}
          <span>Topology &amp; Dispatch Ledger</span>
        </button>
        <button type="button" class="tab-btn ${i.activeTab==="radar"?"is-active":""}" data-tab="radar">
          ${I("terminal")}
          <span>NERC CIP Radar &amp; MCP</span>
        </button>
      </nav>

      <main>
        ${i.activeTab==="gates"?Re(a,n,r):i.activeTab==="quorum"?Ae(a,n,o,r):De(a)}
      </main>
    </div>
  `,Pe(a)}async function H(e){i.simResult=await we(e,i.simInput),C()}function Pe(e){document.getElementById("order-selector")?.addEventListener("change",async t=>{let a=t.target;i.selectedOrderId=a.value,i.simInput={},i.simResult=null,i.signoffFeedback=null,i.tamperDrillActive=!1,i.tamperedLedger=null,i.exportedFormat=null,i.exportedText="";let n=i.workspace?.orders.find(o=>o.orderId===i.selectedOrderId);n&&(i.approverId=n.protectionEngineer.accountId),i.workspace=await V(i.selectedOrderId),C()}),document.querySelectorAll("[data-tab]").forEach(t=>{t.addEventListener("click",()=>{i.activeTab=t.dataset.tab??"gates",C()})}),document.querySelectorAll("[data-open-order]").forEach(t=>{t.addEventListener("click",async()=>{let a=t.dataset.openOrder;a&&(i.selectedOrderId=a,i.activeTab="gates",i.simInput={},i.simResult=null,i.workspace=await V(a),C())})}),document.getElementById("sim-patch")?.addEventListener("change",t=>{i.simInput.applyRelayBaselinePatch=t.target.checked,H(e.orderId)}),document.getElementById("sim-tie")?.addEventListener("change",t=>{i.simInput.transferFeederToTieBreaker=t.target.checked,H(e.orderId)}),document.getElementById("sim-scada")?.addEventListener("change",t=>{i.simInput.restoreScadaAndAckAlarms=t.target.checked,H(e.orderId)}),document.getElementById("sim-loto")?.addEventListener("change",t=>{i.simInput.clearLotoTagsAndGrounds=t.target.checked,H(e.orderId)}),document.getElementById("sim-iso")?.addEventListener("change",t=>{i.simInput.shiftOutageOffPeakWindow=t.target.checked,H(e.orderId)}),document.getElementById("sim-quorum")?.addEventListener("change",t=>{i.simInput.grantDispatchQuorum=t.target.checked,H(e.orderId)}),document.getElementById("btn-sim-all")?.addEventListener("click",()=>{i.simInput={applyRelayBaselinePatch:!0,transferFeederToTieBreaker:!0,restoreScadaAndAckAlarms:!0,clearLotoTagsAndGrounds:!0,shiftOutageOffPeakWindow:!0,grantDispatchQuorum:!0},H(e.orderId)}),document.getElementById("btn-sim-reset")?.addEventListener("click",()=>{i.simInput={},i.simResult=null,C()}),document.getElementById("signoff-approver")?.addEventListener("change",t=>{i.approverId=t.target.value}),document.getElementById("signoff-verdict")?.addEventListener("change",t=>{i.signoffVerdict=t.target.value}),document.getElementById("signoff-rationale")?.addEventListener("input",t=>{i.signoffRationale=t.target.value}),document.getElementById("signoff-jira-comment")?.addEventListener("change",t=>{i.signoffPostJira=t.target.checked}),document.getElementById("btn-submit-signoff")?.addEventListener("click",async()=>{let a=[e.protectionEngineer,e.systemOperator,e.safetyOfficer,e.originator].find(o=>o.accountId===i.approverId)??e.protectionEngineer,n=await Ie({orderOrIssueKey:e.orderId,verdict:i.signoffVerdict,approverId:a.accountId,approverName:a.displayName,approverRole:a.role,rationale:i.signoffRationale,postJiraComment:i.signoffPostJira});n.ok?(i.signoffFeedback={ok:!0,text:`Recorded SHA-256 dispatch clearance #${n.ledger.length} (${n.verification.latestHash.slice(0,16)}...).`},i.tamperDrillActive=!1,i.tamperedLedger=null,i.workspace=await V(e.orderId)):i.signoffFeedback={ok:!1,text:n.error??"Dispatch clearance rejected."},C()}),document.getElementById("btn-tamper-drill")?.addEventListener("click",()=>{let t=i.workspace?.ledgers[e.orderId]??[];i.tamperedLedger=fe(t),i.tamperDrillActive=!0,C()}),document.getElementById("btn-restore-ledger")?.addEventListener("click",()=>{i.tamperDrillActive=!1,i.tamperedLedger=null,C()}),document.getElementById("btn-export-md")?.addEventListener("click",async()=>{let t=await le(e.orderId);i.exportedFormat="markdown",i.exportedText=t.markdown,C()}),document.getElementById("btn-export-adf")?.addEventListener("click",async()=>{let t=await le(e.orderId);i.exportedFormat="adf",i.exportedText=JSON.stringify(t.adf,null,2),C()}),document.getElementById("radar-filter")?.addEventListener("change",t=>{i.radarFilter=t.target.value,C()}),document.getElementById("mcp-tool-select")?.addEventListener("change",t=>{i.mcpTool=t.target.value}),document.getElementById("btn-run-mcp")?.addEventListener("click",async()=>{let t={orderOrIssueKey:e.orderId};i.mcpTool==="simulate-grid-outage-plan"?t={orderOrIssueKey:e.orderId,applyRelayBaselinePatch:!0,transferFeederToTieBreaker:!0,restoreScadaAndAckAlarms:!0,clearLotoTagsAndGrounds:!0,shiftOutageOffPeakWindow:!0,grantDispatchQuorum:!0}:i.mcpTool==="inspect-nerc-cip-radar"?t={projectOrRegionKey:"GRID",maxRecords:10}:i.mcpTool==="record-dispatch-clearance"&&(t={orderOrIssueKey:e.orderId,verdict:"HOLD_REVIEW",approverId:e.protectionEngineer.accountId,approverName:e.protectionEngineer.displayName,approverRole:e.protectionEngineer.role,rationale:"Protection Engineer verified relay coordination settings pending LOTO tag clearance."}),i.mcpResult=await ve(i.mcpTool,t),i.workspace=await V(e.orderId),C()})}async function Fe(){i.workspace=await V(i.selectedOrderId);let e=be();e&&(i.selectedOrderId=e.order.orderId,i.approverId=e.order.protectionEngineer.accountId),C()}Fe();
