<template>
  <div class="min-h-screen bg-background pb-20 md:pb-0">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-[calc(6rem+var(--install-banner-h))] pb-xl px-margin-mobile md:px-margin-desktop">
      <div class="max-w-4xl mx-auto">
        <div class="mb-xl">
          <h1 class="font-display font-bold text-4xl md:text-5xl text-on-surface">Privacy Policy</h1>
          <p class="text-on-surface-variant text-sm mt-2">Last updated: {{ lastUpdated }}</p>
        </div>

        <div class="glass rounded-2xl p-lg md:p-xl space-y-lg">
          <p class="text-on-surface-variant leading-relaxed">
            Welcome to the Privacy Policy for Fortune Palace. This document explains how we collect, use, store, and
            share your personal information when you use our online gaming services. Protecting your privacy is our
            priority. By using our Services, you consent to this policy.
          </p>

          <!-- Key Points -->
          <section class="bg-surface-container-low/50 border border-outline-variant/30 rounded-xl p-lg space-y-md">
            <h2 class="font-display font-bold text-lg text-primary uppercase tracking-wide">Summary of Key Points</h2>
            <ul class="space-y-sm text-sm text-on-surface-variant leading-relaxed list-disc list-inside">
              <li><strong class="text-on-surface">Personal Information We Collect:</strong> We gather personal data based on your interactions with our Services, your choices, and the features you use.</li>
              <li><strong class="text-on-surface">Sensitive Data:</strong> We do not process sensitive personal information such as racial or ethnic origin, religious beliefs, or sexual orientation.</li>
              <li><strong class="text-on-surface">Third-Party Data Collection:</strong> We may collect data from public sources, marketing partners, and social media platforms to improve your experience.</li>
              <li><strong class="text-on-surface">Use of Your Information:</strong> Your data is processed to deliver, improve, and administer our Services, communicate with you, prevent fraud, and comply with laws.</li>
              <li><strong class="text-on-surface">Data Sharing:</strong> We share your data only under specific circumstances with trusted partners, affiliates, or during business transitions.</li>
              <li><strong class="text-on-surface">Your Rights:</strong> Depending on your jurisdiction, you have rights regarding your personal data, including access, correction, and deletion.</li>
              <li><strong class="text-on-surface">Exercising Your Rights:</strong> Requests can be submitted to our support team, and we will act according to applicable data protection laws.</li>
            </ul>
          </section>

          <!-- Table of Contents -->
          <section>
            <h2 class="font-display font-bold text-lg text-primary uppercase tracking-wide mb-md">Table of Contents</h2>
            <ol class="grid grid-cols-1 sm:grid-cols-2 gap-x-lg gap-y-xs text-sm">
              <li v-for="s in sections" :key="s.id">
                <a :href="`#${s.id}`" class="text-secondary hover:underline no-underline">{{ s.num }}. {{ s.title }}</a>
              </li>
            </ol>
          </section>

          <hr class="border-outline-variant/20" />

          <section v-for="s in sections" :key="s.id" :id="s.id" class="scroll-mt-24 space-y-sm">
            <h2 class="font-display font-bold text-xl text-on-surface">{{ s.num }}. {{ s.title }}</h2>
            <p v-for="(p, i) in s.paragraphs" :key="i" class="text-on-surface-variant leading-relaxed text-sm">{{ p }}</p>
          </section>

          <hr class="border-outline-variant/20" />

          <p class="text-on-surface-variant leading-relaxed text-sm">
            By continuing to use Fortune Palace, you affirm that you acknowledge the data practices described in this
            Privacy Policy. Thank you for trusting Fortune Palace — we are committed to protecting your privacy while
            delivering a secure and enjoyable gaming experience.
          </p>
        </div>
      </div>
    </main>
    <AppFooter />
    <MobileBottomNav />
  </div>
</template>

<script setup>
import TopNav          from '@/components/layout/TopNav.vue'
import SideNav         from '@/components/layout/SideNav.vue'
import AppFooter       from '@/components/layout/AppFooter.vue'
import MobileBottomNav from '@/components/layout/MobileBottomNav.vue'

const lastUpdated = 'September 2026'

const sections = [
  {
    id: 'information-we-collect', num: 1, title: 'What Information Do We Collect?',
    paragraphs: [
      'We collect personal data you voluntarily share when registering for our Services, contacting us, or participating in promotions. This may include your name, email address, payment information, and other account details. All data must be accurate and kept up to date.',
      'Information Automatically Collected: When you use our website and apps, we automatically gather technical information such as your IP address, device type, browser details, operating system, language preferences, referring URLs, and usage patterns.',
      'Cookies and Tracking Technologies: Fortune Palace uses cookies, web beacons, and similar technologies to collect information, save preferences, and deliver personalized content. You can manage cookie preferences through your browser settings.'
    ]
  },
  {
    id: 'how-we-process', num: 2, title: 'How Do We Process Your Information?',
    paragraphs: [
      'We process your personal data to provide and improve the Fortune Palace platform; communicate with you regarding your account and promotions; secure the platform against fraud and unauthorized access; comply with legal and regulatory requirements; and conduct marketing with your consent where applicable. We only process data when we have a lawful basis.'
    ]
  },
  {
    id: 'data-sharing', num: 3, title: 'When and With Whom Do We Share Your Personal Information?',
    paragraphs: [
      'Your personal information may be shared in specific situations: Business Transfers — in the event of mergers or acquisitions; Affiliates — with subsidiaries bound by this Privacy Policy; Business Partners — trusted partners to provide services or promotions; Legal Obligations — to comply with legal processes or protect rights and safety.'
    ]
  },
  {
    id: 'cookies', num: 4, title: 'Do We Use Cookies and Other Tracking Technologies?',
    paragraphs: [
      'Yes. Cookies and tracking technologies help us enhance user experience, secure our Services, analyze trends, and display relevant content. These include session cookies, persistent cookies, web beacons, and pixels. You can control or disable cookies via your browser settings, but some features may be affected.'
    ]
  },
  {
    id: 'social-logins', num: 5, title: 'How Do We Handle Your Social Logins?',
    paragraphs: [
      'If you register or log in through third-party accounts such as Google, we may receive profile data such as your name, email, and profile picture. We use this information solely for purposes outlined in this Policy. Please review the privacy policies of those platforms for their own data handling practices.'
    ]
  },
  {
    id: 'international-transfers', num: 6, title: 'Is Your Information Transferred Internationally?',
    paragraphs: [
      'Your data may be transferred, stored, and processed outside your home country. We implement appropriate safeguards and comply with applicable laws to protect your personal information during such transfers.'
    ]
  },
  {
    id: 'retention', num: 7, title: 'How Long Do We Keep Your Information?',
    paragraphs: [
      'We retain your personal information only as long as necessary to fulfill the purposes outlined in this Policy or as required by law. When data is no longer needed, we securely delete or anonymize it. Some information may be kept in backup archives for legal compliance.'
    ]
  },
  {
    id: 'minors', num: 8, title: 'Do We Collect Information from Minors?',
    paragraphs: [
      'We do not knowingly collect personal information from anyone under 18 years old. By using our Services, you confirm you are at least 18. If we discover we have collected data from a minor, we will promptly delete it.'
    ]
  },
  {
    id: 'your-rights', num: 9, title: 'What Are Your Privacy Rights?',
    paragraphs: [
      'You may have rights under applicable laws to access, correct, or delete your personal data. You can also withdraw consent to data processing where applicable. For account changes or closure, contact our support team. Some data may be retained to comply with legal or fraud-prevention requirements.'
    ]
  },
  {
    id: 'do-not-track', num: 10, title: 'Controls for Do-Not-Track Features',
    paragraphs: [
      'Currently, Fortune Palace does not respond to Do-Not-Track signals as there is no uniform industry standard. Should this change, we will update this Policy accordingly.'
    ]
  },
  {
    id: 'updates', num: 11, title: 'Do We Make Updates to This Notice?',
    paragraphs: [
      'We periodically update this Privacy Policy to comply with legal requirements or improve transparency. Changes will be indicated by a revised date, and significant updates may be communicated via email or website notice. Please review this Policy regularly.'
    ]
  },
  {
    id: 'contact', num: 12, title: 'How Can You Contact Us About This Notice?',
    paragraphs: [
      'For questions, concerns, or to exercise your privacy rights, please contact us through the support options available in your account dashboard.'
    ]
  },
  {
    id: 'review-data', num: 13, title: 'How Can You Review, Update, or Delete Your Data?',
    paragraphs: [
      'You may request access, correction, or deletion of your personal information by contacting our support team. We will respond in accordance with applicable laws.'
    ]
  }
]
</script>
