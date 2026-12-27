import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

// Install only into the disposable fixture copy, never the normal website.
export async function installDemo(cwd, env) {
  assert.equal(cwd, path.resolve(".private/full-demo"));
  assert.equal(env.EMAIL_PROVIDER, "fixture");
  assert.match(env.RIDER_DATA_DIR, /^\.private\/qa\d+$/);
  assert(
    !env.DATABASE_URL && !env.RAZORPAY_KEY_SECRET && !env.FIREBASE_PROJECT_ID,
  );
  function edit(file, changes) {
    const filename = path.join(cwd, "app", file);
    let source = fs.readFileSync(filename, "utf8").replaceAll("\r\n", "\n");
    for (const [from, to] of changes) {
      const next = source.replace(from, to);
      assert.notEqual(next, source, "Demo integration changed in " + file);
      source = next;
    }
    fs.writeFileSync(filename, source);
  }
  edit("layout.tsx", [
    [
      "<Provider>{children}</Provider>",
      '<div style={{background:"#004f3a",color:"white",padding:"7px 12px",textAlign:"center",fontSize:13,fontWeight:600}}>Rider’s Story demo · Sample details only · No real payments</div><Provider>{children}</Provider>',
    ],
  ]);
  edit("server/identity.ts", [
    [
      "return { challenge, localInbox: inbox };",
      "return { challenge, localInbox: inbox, demoCode: code };",
    ],
  ]);
  edit("access.tsx", [
    [
      "  async function finish() {",
      '  async function sampleLogin(){wait(true);note("");try{const data={channel:"email",email:"guest"+Date.now()+"@example.com",name:"Demo Rider",signup:true,terms:true,city:"Ahmedabad",mobile:"+919"+String(Date.now()).slice(-9)};const {challenge,demoCode}=await api("code",data); await api("verify",{...data,challenge,code:demoCode});await finish()}catch(e){note(issue(e))}finally{wait(false)}}\n  async function finish() {',
    ],
    [
      '<div className="switch">',
      '<button className="btn" type="button" disabled={busy||!ready} onClick={sampleLogin}>Continue as demo customer</button><small>Use sample details for this walkthrough. No email is sent.</small><div className="switch">',
    ],
    [
      "set(r.challenge);",
      'set(r.challenge);note("Local demo code: "+r.demoCode);',
    ],
  ]);
  edit("api/booking-review/route.ts", [
    [
      "await allowed(true);",
      'requireOK(process.env.EMAIL_PROVIDER==="fixture" && /^\\.private\\/qa\\d+$/.test(process.env.RIDER_DATA_DIR||"") && process.env.RIDER_MODE==="local","Demo disabled",403);await allowed(true);',
    ],
    ["revision: staff ? r?.revision : undefined,", "revision:r?.revision,"],
    [
      'requireOK(staff, "Administrator access required.", 403);',
      'requireOK(staff || action==="approve" || action==="reject","Demo review only",403);',
    ],
    [
      'if (action === "order") {',
      'if(action==="demoPay"){ requireOK(!staff && r?.state==="Approved","Approval required",403);const method=String(f.get("method"));requireOK(["UPI","Card","Net banking"].includes(method),"Choose a payment method.");requireOK((await fleetStatus(q,b.trip.start,b.trip.end,id))[b.car]==="Available","Vehicle unavailable.");await q("update booking_reviews set state=$2,payment=$3,paid_at=now() where booking=$1",[id,"Paid","DEMO-"+method+"-"+nonce().slice(0,8)]);await audit(q,actor,"Simulated token payment",id);return {paid:true};} if (action === "order") {',
    ],
  ]);
  edit("review-panel.tsx", [
    [
      "const [files, setFiles]",
      'const [method,pick]=useState("UPI");const [failed,fail]=useState(false);const [files, setFiles]',
    ],
    ["if (staff && review)", "if (review)"],
    [
      /            <p>\n              Take a photo[\s\S]*?            <label className="check">/,
      '<p>Demo only · No personal information needed.</p><input type="hidden" name="occupation" value="Student"/><button className="btn" type="button" onClick={async()=>{const next:Record<string,File>={};for(const [i,name] of fields.entries()){const canvas=document.createElement("canvas");canvas.width=640;canvas.height=400;const ctx=canvas.getContext("2d")!;ctx.fillStyle="#e0f5ec";ctx.fillRect(0,0,640,400);ctx.fillStyle="#004130";ctx.font="bold 30px sans-serif";ctx.fillText("DEMO ONLY",42,100);ctx.fillText(docs[i],42,200);const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg"));next[name]=new File([blob!],name+".jpg",{type:"image/jpeg"})}setFiles(next)}}>Use sample documents</button>{docs.map((d,i)=><span key={d}>{files[fields[i]]?"✓ ":"○ "}{i===2?"College ID":d}</span>)}<label className="check">',
    ],
    [
      /I consent to[\s\S]*?masked\./,
      "I agree to submit these sample documents for demo review.",
    ],
    [
      /          <p>\n            Check My Bookings[\s\S]*?          <\/p>/,
      '<><b>Simulate admin review</b><p>Sample Aadhaar, driving licence and college ID received. Enter the booking token to approve.</p><form onSubmit={e=>{e.preventDefault();void act("approve",new FormData(e.currentTarget))}}><input type="hidden" name="checked" value="on"/><label>Token amount (₹)<input name="amount" type="number" min="1" max="9999999.99" step="0.01" required placeholder="Enter amount in INR"/></label><button className="btn" disabled={busy}>Approve &amp; continue</button></form><button disabled={busy} onClick={()=>{const f=new FormData();f.set("reason","Please resubmit the sample documents.");void act("reject",f)}}>Request corrections</button></>',
    ],
    [
      /\{r\.state === "Approved" &&\n        r\.active &&[\s\S]*?\{r\.ordered &&/,
      '{r.state==="Approved"&&r.active&&<><p>Simulated checkout · No money will be charged.</p><label>Payment method<select value={method} onChange={e=>pick(e.target.value)}>{["UPI","Card","Net banking"].map(m=><option key={m}>{m}</option>)}</select></label>{failed&&<p role="alert">Demo payment failed. Try again.</p>}<button className="btn" disabled={busy} onClick={()=>{const f=new FormData();f.set("method",method);void act("demoPay",f)}}>{failed?"Retry":"Simulate payment"} · {money(r.paise)}</button><button onClick={()=>fail(true)}>Simulate a failed payment</button></>}{r.state==="Paid"&&<><h3>Demo payment successful</h3><p>Receipt for {id} · No actual charge</p><a className="btn" href="/dashboard/bookings/">View My Bookings</a><a href="/">Back to home</a></>}{r.ordered &&',
    ],
  ]);
}
