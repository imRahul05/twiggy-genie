import Link from 'next/link';
import '../app.css';

export const metadata = { title: 'Privacy and safety · Twiggy' };

export default function Page() {
  return (
    <main className="page narrow words">
      <h1>Privacy and safety</h1>
      <section className="panel">
        <h2>What Twiggy keeps</h2>
        <ul>
          <li>Your name, email, delivery address, diet, allergies and budget.</li>
          <li>Your orders, your cart and your latest chat with Genie. &ldquo;New chat&rdquo; clears the chat.</li>
          <li>Your exact location, only if you tap &ldquo;Use my current location&rdquo; and then confirm it. You can remove it in your profile.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>What leaves Twiggy</h2>
        <ul>
          <li>To answer you, Genie sends your message and recent chat, city, diet, allergies, budget and the dishes you often order to an AI model run by another company. Your profile name, email, saved address and exact location are not sent. If you type them in the chat, they are part of your message.</li>
          <li>In voice chat, your voice goes to Deepgram, a speech company, only while Genie is listening or talking. It turns speech into text and reads answers aloud. We ask Deepgram not to train on it, and Twiggy doesn&rsquo;t keep recordings. If Deepgram isn&rsquo;t available, your browser does this instead, sometimes with its own online service.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Food safety</h2>
        <ul>
          <li>Every dish is checked against your diet and allergies by fixed rules, not by the AI.</li>
          <li>Those checks use the allergens listed for each dish. A kitchen can still have traces, so with a severe allergy, ask the restaurant first.</li>
          <li>Nothing is ordered until you see the bill and say yes.</li>
        </ul>
      </section>
      <section className="panel">
        <h2>This is a demo</h2>
        <p>Twiggy was built for India AI Open 2026. The restaurants are sample data. No real food is delivered and no money is taken.</p>
      </section>
      <p>You can delete your account and everything in it from your <Link href="/profile">profile</Link>.</p>
    </main>
  );
}
