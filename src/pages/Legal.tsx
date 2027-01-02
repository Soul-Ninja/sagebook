import type { ReactNode } from 'react';
import { Link } from '@/components/Link';
import { PageTitle } from '@/components/PageTitle';
import { CONTACT_EMAIL, SHARES_PER_DAY } from '@/lib/world';

// Every statement here must stay true of the code. Change the date with the text.
const UPDATED = '2 January 2027';

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-11">
    <h2 className="display mb-3 text-4xl">{title}</h2>
    <div className="space-y-3">{children}</div>
  </section>
);
const List = ({ children }: { children: ReactNode }) => <ul className="list-[square] space-y-2 pl-5 marker:text-sun-deep">{children}</ul>;

/** The public contact address; a build without one says so instead of showing a dead link. */
export const Contact = () =>
  CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} className="underline wrap-anywhere">{CONTACT_EMAIL}</a> : <strong>[contact address not set]</strong>;

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="bleed">
      <PageTitle tone="ink" intro={`Last updated ${UPDATED}`}>{title}</PageTitle>
      <div className="max-w-[66ch] text-lg leading-relaxed">{children}</div>
    </article>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of Use">
      <p>These terms apply when you use Sagebook. By using it you agree to them. If you don't agree, please don't use it.</p>
      <Part title="Who can use it">
        <p>You must be at least 18, or have a parent or guardian who agrees to these terms for you.</p>
      </Part>
      <Part title="Your recipes are yours">
        <p>You keep all rights to what you write and upload. Recipes are private unless you choose "Share with the world".</p>
        <p>When you share a recipe, you let us show it to anyone, and you let other cooks save, change, cook from and share their own copies, with a credit to yours. You can stop sharing at any time. Copies that other cooks already saved stay with them.</p>
      </Part>
      <Part title="What you may share">
        <p>Share only recipes that are your own version, written in your own words, with photos you have the right to use. Don't share:</p>
        <List>
          <li>text or photos copied from a book, website or video without permission</li>
          <li>spam or adverts, in recipes or in replies</li>
          <li>anything hateful, sexual, violent, illegal or meant to hurt someone</li>
          <li>other people's private information</li>
          <li>instructions that you know are dangerous to eat or make</li>
        </List>
        <p>The same goes for replies. Each cook can share up to {SHARES_PER_DAY} recipes a day.</p>
      </Part>
      <Part title="Reports and removal">
        <p>Anyone can report a shared recipe or a reply. The cook who shared a recipe can delete replies to it. We may hide a recipe, delete a reply, or stop an account from sharing and replying, if it breaks these terms. If your work was copied, or you think we made a mistake, write to <Contact />.</p>
      </Part>
      <Part title="The recipe library">
        <p>Most recipes on Discover come from the <a href="https://en.wikibooks.org/wiki/Cookbook:Table_of_Contents" target="_blank" rel="noopener noreferrer" className="underline">Wikibooks Cookbook</a>, written by its contributors. You may copy, change and share them under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY-SA 4.0</a>: keep the credit, and share your version on the same terms. Sagebook keeps the credit on copies you save. Each photo names its maker and its own licence.</p>
      </Part>
      <Part title="Cook safely">
        <p>Library and shared recipes are written by other people, and we don't test them. Scaled amounts, tidied recipes and imported recipes are worked out by software and can be wrong. Check ingredients for allergies, and check cooking times and temperatures yourself. Nothing here is medical or dietary advice.</p>
      </Part>
      <Part title="The service">
        <p>Sagebook is free and comes as it is. It may change, break or close, so keep your own copy: Settings has "Download my data". As far as the law allows, we aren't responsible for loss or harm that comes from using it.</p>
      </Part>
      <Part title="Changes and contact">
        <p>If we change these terms, we'll update the date above. Questions: <Contact />. See also the <Link href="/privacy" className="underline">Privacy page</Link>.</p>
      </Part>
    </LegalPage>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy">
      <p>What Sagebook keeps, who can see it, and how to have it removed. We don't sell your information or show adverts.</p>
      <Part title="What we keep">
        <List>
          <li><strong>Your account.</strong> As a guest, a random ID. If you continue with Google, also your name, email address and picture from Google. If you sign up with an email address, that address; Firebase keeps your password scrambled, and we can't see it.</li>
          <li><strong>Your cookbooks and recipes</strong>, with their photos. Deleted recipes are kept so you can restore them.</li>
          <li><strong>If you share recipes:</strong> your cook name, bio and picture.</li>
          <li><strong>Likes, saves, replies and reports</strong> you make on shared recipes, with your account ID and the time. You can delete your own replies.</li>
          <li><strong>On your device only:</strong> a copy of your recipes for offline use, the foods you last asked the Sage about, timers, cooking progress and unsaved drafts.</li>
        </List>
      </Part>
      <Part title="What other people can see">
        <p>Only what you share: the recipe, your replies, your cook name, bio and picture, and your account ID, which is a code in the web address of your cook page. The records behind like and save counts are also public, and show account IDs but not names. Your email, private recipes and cookbooks are never shown. Reports are seen only by us.</p>
        <p>Photos are stored at web addresses that are hard to guess but open to anyone who has the link, even for a private recipe.</p>
      </Part>
      <Part title="Who helps us run it">
        <List>
          <li><strong>Google Firebase</strong> stores accounts, cookbooks and recipes.</li>
          <li><strong>Cloudflare</strong> delivers the site. When you talk with the Sage, your messages, the recipe you are writing and anything you put in "About your cooking" in Settings go to an AI model that runs at Cloudflare. If you add a video or photo, your device sends the sound and a few still pictures, or the photo, to be read there too; the video file itself stays with you. We don't keep any of it; we count how many times a day you use it.</li>
          <li><strong>Google's Gemini</strong> helps in two cases. It may watch a YouTube video when you give the Sage its link and the recipe isn't written under it. And when Cloudflare's AI can't answer, for example because the day's free use is gone, your message goes to Gemini instead, with the same recipe, photos and "About your cooking" text. It doesn't get your name or account. Google may use what it gets to improve its products, and people there may read it, so leave out anything private. Both are off in the EU, the UK and Switzerland.</li>
          <li><strong>Cloudinary</strong> stores photos and pictures.</li>
          <li><strong>Wikimedia</strong> supplies the photos of library recipes, and gets your visit when one is shown.</li>
          <li><strong>YouTube</strong> supplies video previews, and gets your visit when a recipe has a video.</li>
          {import.meta.env.VITE_FIREBASE_MEASUREMENT_ID && <li><strong>Google Analytics</strong> counts visits and uses cookies to do it.</li>}
        </List>
        <p>When you import a link, our server opens that page for you, so the other site doesn't see you. These companies may store information outside your country.</p>
      </Part>
      <Part title="Your choices">
        <List>
          <li><strong>Get a copy:</strong> Settings, then "Download my data".</li>
          <li><strong>Stop sharing:</strong> the menu on any recipe you shared. Copies other cooks saved stay with them.</li>
          <li><strong>Correct it:</strong> edit your recipes and your cook profile at any time.</li>
          <li><strong>Delete everything:</strong> write to <Contact /> from the email address on your account, and we'll delete your account and what we keep about you.</li>
        </List>
        <p>Guests: clearing this site's data in your browser ends your guest account for good, and we have no way to know which recipes were yours.</p>
      </Part>
      <Part title="Children">
        <p>Sagebook isn't meant for anyone under 18 without a parent or guardian's agreement. If a child has shared something, write to us and we'll remove it.</p>
      </Part>
      <Part title="Changes and contact">
        <p>If this page changes, we'll update the date above. Questions or complaints: <Contact />. See also the <Link href="/terms" className="underline">Terms of Use</Link>.</p>
      </Part>
    </LegalPage>
  );
}
