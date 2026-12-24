import { STOPS } from './scene/stops';

/** Markup for the scroll story. `mountStory` drives it once the page has hydrated. */
export default function Story() {
  return (
    <>
      <div id="track"><div id="top"></div><div id="stage"><canvas id="gl" role="img" aria-label="A 3D story: a woman orders dinner by voice, Genie checks the rules and the bill, a street kitchen cooks, and a rider brings the food to her door"></canvas>
      <picture><source media="(max-width:760px)" srcSet="/genie/poster-phone.jpg" /><img src="/genie/poster.jpg" alt="" /></picture><div className="shade"></div>
      <div className="pin hub" data-p="server">Twiggy server</div><div className="pin" data-p="hall">Genie checks</div><div className="pin" data-p="kitchen">Saffron Tiffin</div><div className="pin" data-p="road">On the road</div><div className="pin" data-p="door">Your door</div>
      <div id="veil"></div>
      <section className="copy" data-a="-1" data-b="1.15"><h1>&ldquo;Something veg, under 300. And quick.&rdquo;</h1><p>Say it the way you&rsquo;d say it at home, in Hindi, English or Hinglish. Genie catches what you want, what you&rsquo;ll spend and how soon.</p><dl><div><dt>Diet</dt><dd>Veg</dd></div><div><dt>Budget</dt><dd>Under ₹300</dd></div><div><dt>When</dt><dd>Soon</dd></div></dl><p className="go hero"><button className="btn" type="button" data-play=""><svg viewBox="0 0 24 24" aria-hidden="true"><path className="p" d="M8 5v14l11-7z" /><path className="q" d="M7 5h4v14H7zM14 5h4v14h-4z" /></svg>Play the story</button><span className="with">1 minute, with sound</span></p></section>
      <section className="copy" data-a="2.25" data-b="3.95"><h2>Genie checks before it chooses</h2><p>It knows your diet and allergies, then finds the kitchens that can reach you. Every dish that might suit you goes on the belt.</p></section>
      <section className="copy" data-a="4.12" data-b="6.05"><h2>The rules are code, not promises</h2><p>Not veg, or over budget? It never gets past the gate. No clever wording on a menu can talk its way through.</p></section>
      <section className="copy" data-a="6.35" data-b="7.62"><h2>You hear the total first</h2><p>₹287, with GST, delivery and fees already in it. Nothing moves until you say yes, and that yes works once, for this order only.</p></section>
      <section className="copy" data-a="8.55" data-b="10.05"><h2>Saffron Tiffin gets the ticket</h2><p>The dosa goes on the tawa and a rider waits outside.</p><div className="eta" role="img" aria-label="12 minutes to cook, 4 to pick up, 6 to ride: 22 minutes"><i style={{ flex: 12 }}><b>12</b> cook</i><i style={{ flex: 4 }}><b>4</b></i><i style={{ flex: 6 }}><b>6</b> ride</i></div><p className="sm">22 minutes: cooking, pickup, then a 2.4 km ride.</p></section>
      <section className="copy" data-a="10.35" data-b="12.35"><h2>How much longer?</h2><p>Ask on the way and Genie answers from live tracking.</p><div className="live"><b id="eta">6 min</b><span id="km">2.4 km to go</span><u><i id="bar"></i></u></div></section>
      <section className="copy" data-a="12.75" data-b="14.25"><h2>Delivered in 22 minutes</h2><p>One sentence, one yes, and ₹287 exactly as you heard it.</p></section>
      <section className="copy last" data-a="15.7" data-b="99"><h2>Every order runs through one server</h2><p>Genie, Claude, ChatGPT or your own agent: the same tools and the same rules for everyone.</p><p className="go"><a className="btn" href="#developers">Plug in an agent</a></p></section>
      <nav id="rail" aria-label="Story">{STOPS.map(([label, at]) => <a key={label} href="#top" data-at={at}><i /><span>{label}</span></a>)}</nav>
      <div id="hint">Or scroll at your own pace</div>
      <div id="cap" aria-live="polite"><b></b><span></span></div>
      <div id="ctl">
      <button id="play" type="button" data-play=""><svg viewBox="0 0 24 24" aria-hidden="true"><path className="p" d="M8 5v14l11-7z" /><path className="q" d="M7 5h4v14H7zM14 5h4v14h-4z" /></svg><span>Play the story</span></button>
      <button id="snd" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path className="w" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" /><path className="x" d="M16.5 9.5l5 5M21.5 9.5l-5 5" /></svg></button>
      </div><div id="fade"></div></div></div>
      <div id="load" role="status" aria-live="off"><strong><span id="pc">0</span><small>%</small></strong><u><i id="pb"></i></u><p id="pt">Setting up the living room</p><p id="ps">The 3D scenes load once, then scrolling is smooth.</p></div>
    </>
  );
}
