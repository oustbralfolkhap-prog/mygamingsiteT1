<template>
  <div class="min-h-screen bg-background pb-20 md:pb-0">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-[calc(6rem+var(--install-banner-h))] pb-xl px-margin-mobile md:px-margin-desktop">
      <div class="max-w-4xl mx-auto">
        <div class="mb-xl">
          <h1 class="font-display font-bold text-4xl md:text-5xl text-on-surface">Terms & Conditions</h1>
          <p class="text-on-surface-variant text-sm mt-2">Last updated: {{ lastUpdated }}</p>
        </div>

        <div class="glass rounded-2xl p-lg md:p-xl space-y-lg">
          <p class="text-on-surface-variant leading-relaxed">
            These Legal Terms constitute a legally binding agreement between Fortune Palace and you, governing your
            access to and use of our website, mobile application, and any related services. By accessing or using
            the Services, you acknowledge that you have read, understood, and agree to be bound by these Legal
            Terms.
          </p>
          <p class="text-on-surface-variant leading-relaxed">
            The Services are intended for individuals who are at least 18 years old. Persons under 18 are prohibited
            from using or registering for the Services.
          </p>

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
            <ul v-if="s.list" class="grid grid-cols-2 sm:grid-cols-3 gap-x-md gap-y-1 text-sm text-on-surface-variant list-disc list-inside">
              <li v-for="item in s.list" :key="item">{{ item }}</li>
            </ul>
          </section>

          <hr class="border-outline-variant/20" />

          <p class="text-on-surface-variant leading-relaxed text-sm">
            By using Fortune Palace you acknowledge that you have read, understood, and agreed to these Legal Terms in
            full. Your continued use of Fortune Palace constitutes your acceptance of any changes.
          </p>
          <p class="font-display font-bold text-center text-primary uppercase tracking-wide text-sm pt-sm">
            We look forward to providing you with a safe, fun, and fair gaming experience.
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
    id: 'our-services', num: 1, title: 'Our Services',
    paragraphs: [
      'Fortune Palace provides a diverse range of social gaming experiences through our website and mobile application, offering free-to-play casino-style games, virtual goods, in-game currency, and premium features. Our platform includes cross-platform access, regular updates, new game releases, seasonal events, and a live support chat feature. We reserve the right to modify, suspend, or discontinue any aspect of our Services at any time.'
    ]
  },
  {
    id: 'eligibility', num: 2, title: 'Eligibility & User Responsibilities',
    paragraphs: [
      "To use Fortune Palace' Services, you must be at least 18 years old or the legal age of majority in your jurisdiction, whichever is higher. You are responsible for ensuring your use of the Services complies with all applicable laws. You agree to provide accurate information during registration, maintain the confidentiality of your account credentials, and accept full responsibility for all activities under your account."
    ]
  },
  {
    id: 'registration', num: 3, title: 'User Registration & Account Security',
    paragraphs: [
      'You may be required to create an account by providing accurate, complete, and current information. You are solely responsible for safeguarding your account credentials and all activities conducted under your account. We strongly recommend using a strong unique password and enabling any available security measures. If you suspect unauthorized access, notify us immediately through the support channels in your account.'
    ]
  },
  {
    id: 'intellectual-property', num: 4, title: 'Intellectual Property Rights',
    paragraphs: [
      'All content, features, and functionality available through the Services are the exclusive property of Fortune Palace, its licensors, or other content providers, protected by applicable copyright, trademark, patent, and other intellectual property laws. Except as expressly permitted, you may not reproduce, distribute, modify, or transmit any material from the Services without our prior written consent.'
    ]
  },
  {
    id: 'virtual-goods', num: 5, title: 'Products & Virtual Goods',
    paragraphs: [
      'The Services may offer access to virtual goods, including in-game currency, items, and other digital content, which hold no real-world monetary value and cannot be exchanged for legal tender outside the Services. Virtual Goods are licensed to you on a limited, personal, non-transferable, and revocable basis. All purchases of Virtual Goods are final and non-refundable unless otherwise required by applicable law.'
    ]
  },
  {
    id: 'payment', num: 6, title: 'Purchases & Payment',
    paragraphs: [
      'We accept the following forms of payment:'
    ],
    list: ['Chime', 'PayPal', 'Visa', 'Mastercard', 'Bank Transfer', 'Cryptocurrency (USDT, Bitcoin)'],
  },
  {
    id: 'refund-policy', num: 7, title: 'Refund Policy',
    paragraphs: [
      'All purchases made through our Services are final, and we do not offer refunds or exchanges except as required by applicable law. In the event of a technical error or duplicate charge, you may request a review by contacting support within 7 days of the transaction, including proof of purchase.'
    ]
  },
  {
    id: 'software-license', num: 8, title: 'Software License',
    paragraphs: [
      'We grant you a limited, non-exclusive, non-transferable, revocable license to access and use our Services solely for personal, non-commercial entertainment purposes. You may not copy, modify, distribute, sell, lease, reverse engineer, or attempt to extract the source code of our software unless expressly permitted by law.'
    ]
  },
  {
    id: 'prohibited-activities', num: 9, title: 'Prohibited Activities',
    paragraphs: [
      'You agree not to use the Services for any unlawful, harmful, or disruptive purposes. This includes cheating, exploiting bugs, engaging in fraud, distributing malware, infringing on intellectual property rights, harassing other users, or attempting to gain unauthorized access to our systems. Any such activity may result in suspension or termination of your account.'
    ]
  },
  {
    id: 'user-content', num: 10, title: 'User-Generated Content',
    paragraphs: [
      'By submitting any content through the Services, you grant us the right to store, display, reproduce, modify, and distribute such content to operate, promote, and improve the Services. You are solely responsible for the legality, accuracy, and appropriateness of the content you create or share.'
    ]
  },
  {
    id: 'contribution-license', num: 11, title: 'Contribution License',
    paragraphs: [
      'By contributing any ideas, suggestions, or feedback to us, you grant us a worldwide, perpetual, irrevocable, royalty-free, transferable license to use, reproduce, modify, adapt, publish, translate, distribute, and display your contributions in any media without any obligation to compensate you.'
    ]
  },
  {
    id: 'reviews-feedback', num: 12, title: 'Guidelines for Reviews & Feedback',
    paragraphs: [
      'When posting reviews or feedback you agree to provide honest, fair, and factual information. Reviews must not contain offensive, defamatory, or unlawful language. We reserve the right to monitor, edit, remove, or refuse any review that violates these guidelines or is otherwise inappropriate.'
    ]
  },
  {
    id: 'mobile-license', num: 13, title: 'Mobile Application License',
    paragraphs: [
      'We grant you a limited, non-exclusive, non-transferable, and revocable license to download, install, and use the Fortune Palace mobile application solely for your personal, non-commercial use. You agree not to copy, modify, distribute, sell, lease, or reverse engineer the App.'
    ]
  },
  {
    id: 'social-media', num: 14, title: 'Social Media Integration',
    paragraphs: [
      "Our Services allow you to link, connect, or share content through third-party social media platforms. By integrating your Fortune Palace account with these platforms, you authorize us to access certain information from your profile as permitted by the platform's settings. We are not responsible for the actions or data practices of these third parties."
    ]
  },
  {
    id: 'service-management', num: 15, title: 'Service Management & Updates',
    paragraphs: [
      'Fortune Palace reserves the right to modify, suspend, or discontinue any feature, content, or service at any time without prior notice. We may also release updates to enhance user experience, security, and functionality. By continuing to use our Services, you agree to receive such updates automatically.'
    ]
  },
  {
    id: 'privacy-policy', num: 16, title: 'Privacy Policy',
    paragraphs: [
      'Your privacy is important to us. Fortune Palace collects, processes, and stores personal information under applicable data protection laws and our Privacy Policy. By using our Services, you consent to the collection and use of your information as described in our Privacy Policy.'
    ]
  },
  {
    id: 'dmca', num: 17, title: 'Copyright Infringements (DMCA)',
    paragraphs: [
      'Fortune Palace respects the intellectual property rights of others. If you believe your copyrighted work has been used on our Services in a way that constitutes copyright infringement, please notify us with a written takedown request. Upon receiving a valid notice, we will promptly investigate and remove or disable access to the infringing content.'
    ]
  },
  {
    id: 'term-termination', num: 18, title: 'Term & Termination',
    paragraphs: [
      'These Legal Terms remain in effect until terminated by either you or Fortune Palace. You may terminate your account at any time. We reserve the right to suspend, restrict, or terminate your access without prior notice if you violate these Legal Terms or engage in conduct that harms our community or operations.'
    ]
  },
  {
    id: 'governing-law', num: 19, title: 'Governing Law & Jurisdiction',
    paragraphs: [
      'These Legal Terms are governed by the laws of the jurisdiction in which Fortune Palace operates. By using our Services, you agree to submit to the exclusive jurisdiction of the courts in that jurisdiction for any disputes arising from these Legal Terms.'
    ]
  },
  {
    id: 'dispute-resolution', num: 20, title: 'Dispute Resolution',
    paragraphs: [
      'In the event of any dispute, you agree to first attempt to resolve the matter informally by contacting our support team. If unresolved, both parties agree to submit to binding arbitration conducted per the rules of a recognized arbitration body.'
    ]
  },
  {
    id: 'corrections', num: 21, title: 'Corrections & Errors',
    paragraphs: [
      'While we strive to ensure accuracy, Fortune Palace does not guarantee that all content including descriptions, pricing, or technical details is error-free. We reserve the right to correct any errors or omissions and update information without prior notice.'
    ]
  },
  {
    id: 'disclaimer', num: 22, title: 'Disclaimer of Warranties',
    paragraphs: [
      "Fortune Palace provides its Services on an 'as is' and 'as available' basis without any warranties, express or implied. We do not guarantee that the Services will be uninterrupted, error-free, secure, or free from viruses. Your use of the Services is at your sole risk."
    ]
  },
  {
    id: 'limitation-liability', num: 23, title: 'Limitation of Liability',
    paragraphs: [
      'To the maximum extent permitted by law, Fortune Palace and its affiliates shall not be liable for any indirect, incidental, special, consequential, or punitive damages. Our total liability to you shall not exceed the amount you have paid to us during the twelve months preceding the claim.'
    ]
  },
  {
    id: 'indemnification', num: 24, title: 'Indemnification',
    paragraphs: [
      'You agree to indemnify, defend, and hold harmless Fortune Palace, its affiliates, officers, directors, employees, and agents from and against any claims, damages, liabilities, losses, costs, or expenses arising out of your violation of these Legal Terms or your use of the Services.'
    ]
  },
  {
    id: 'account-deletion', num: 25, title: 'User Data & Account Deletion',
    paragraphs: [
      'You may request deletion of your account and associated personal data at any time by contacting our support team. Deletion is irreversible and you will lose access to all data and content associated with your account. Fortune Palace is not responsible for any loss resulting from account deletion.'
    ]
  },
  {
    id: 'electronic-communications', num: 26, title: 'Electronic Communications, Transactions & Signatures',
    paragraphs: [
      "By using Fortune Palace' Services, you consent to receive electronic communications from us. All transactions and contracts entered into electronically are legally binding and enforceable. Electronic signatures have the same legal effect as handwritten signatures."
    ]
  },
  {
    id: 'sms', num: 27, title: 'SMS Text Messaging',
    paragraphs: [
      'By providing your mobile phone number and opting in, you agree to receive SMS messages from Fortune Palace related to account notifications, promotions, and service updates. Standard messaging and data rates may apply. Reply STOP to any message to opt out at any time.'
    ]
  },
  {
    id: 'california', num: 28, title: 'California Users & Residents Notice',
    paragraphs: [
      'California residents have rights under the CCPA to access, delete, or learn about data we collect. For details, see our Privacy Policy or contact support. Unresolved complaints may be directed to the California Department of Consumer Affairs.'
    ]
  },
  {
    id: 'miscellaneous', num: 29, title: 'Miscellaneous',
    paragraphs: [
      'These Legal Terms constitute the entire agreement between you and Fortune Palace regarding your use of the Services. Failure to enforce any right shall not constitute a waiver. If any provision is found invalid, the remaining provisions will continue in full force.'
    ]
  },
  {
    id: 'contact-us', num: 30, title: 'Contact Us',
    paragraphs: [
      'If you have any questions, concerns, or requests regarding these Legal Terms, please contact Fortune Palace customer support through the available channels on our website or mobile application. We strive to respond promptly and assist you in resolving any issues.'
    ]
  }
]
</script>
