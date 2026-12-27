export default function Privacy() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <h1 className="text-3xl font-semibold mb-4">Privacy Policy</h1>
      <p className="text-ink/70 leading-relaxed mb-4">
        MIZERO is a graduation project, not a commercial company. This policy explains, in plain
        language, what data we collect and how it's used.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">What we collect.</strong> When you create an account, we
        store your name, email address, and a password. When you file a report, we store the
        item details you provide — title, description, category, location, date, and an optional
        photo.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Services that help us run MIZERO.</strong> Photos you upload
        are stored with Cloudinary. The text of your chat messages, and voice messages if you use
        the microphone button, are sent to OpenAI so the assistant can understand them and turn
        speech into text. Reports and accounts are stored in a PostgreSQL database hosted on Neon,
        and the app runs on Vercel and Render. We do not sell your data and we do not use
        advertising or analytics trackers.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Camera, photos and microphone.</strong> The mobile app asks
        for camera, photo and microphone access only when you choose to add a photo or record a
        voice message. You can refuse, and the rest of the app still works.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Passwords.</strong> Your password is never stored in plain
        text. It's hashed with bcrypt before it touches our database, so even we can't read it
        back.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Contact info.</strong> Your phone number or email is only
        shared with another user after a match between your report and theirs has been confirmed
        by both sides. It is never shown publicly on a listing.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">No guarantees.</strong> MIZERO uses automated matching to
        suggest possible connections between lost and found reports, but there is no guarantee
        that a lost item will be recovered or that a suggested match is correct.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Cookies and local storage.</strong> MIZERO doesn't use
        third-party tracking or advertising cookies. Your browser's (or the app's) local storage is used only to
        keep you signed in and to remember your preferred language — nothing here is sold or
        shared with advertisers.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">Deleting your data.</strong> You can delete your account and
        all report, match and message data yourself in the app or on the website, under Dashboard →
        Settings → Delete my account. Step-by-step help is on the{' '}
        <a href="/delete-account" className="text-clay hover:underline">account deletion page</a>.
        If you cannot sign in, ask us via the{' '}
        <a href="/contact" className="text-clay hover:underline">contact page</a>.
      </p>
      <p className="text-ink/70 leading-relaxed">
        This project was built for academic purposes. If you have questions about your data,
        reach out via the <a href="/contact" className="text-clay hover:underline">contact page</a>.
      </p>
    </div>
  );
}
