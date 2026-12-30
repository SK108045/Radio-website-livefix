export const CONTRACT_VERSION = '2026-12-30-v2'

export const CONTRACT_TITLE = 'Music Hosting & Revenue-Sharing Agreement'
export const CONTRACT_SUBTITLE = 'RiengRadio × BoomGang'

export const HOST_NAME = 'RiengRadio'
export const HOST_URL = 'https://www.riengradio.co.ke'
export const HOST_REPRESENTATIVE = 'Bura Owino'
export const HOST_REPRESENTATIVE_TITLE = 'Chief Executive Officer'

export const REVENUE_SHARES = [
  { party: 'BoomGang', role: 'Artist / Label supplying the Catalogue', share: '65%' },
  { party: 'RiengRadio', role: 'Platform host and distributor', share: '35%' },
] as const

export type ContractClause = { label: string; text: string }
export type ContractSection = { heading: string; clauses: ContractClause[] }

export const CONTRACT_PARTIES = [
  {
    name: 'RiengRadio',
    description: 'The digital radio and music platform operating at riengradio.co.ke, represented by Bura Owino, Chief Executive Officer (the "Host").',
  },
  {
    name: 'BoomGang',
    description: 'The artist, label or music collective identified by the authorised signatory in the signing record (the "Artist/Label").',
  },
] as const

export const CONTRACT_OPENING =
  'This Agreement sets out the terms on which the Host will host, promote, stream and sell the Artist/Label\'s music catalogue through riengradio.co.ke. It takes effect when the Artist/Label completes the electronic signing process. Each is a "Party"; together they are the "Parties".'

export const CONTRACT_SECTIONS: ContractSection[] = [
  {
    heading: '1. APPOINTMENT, CATALOGUE AND LICENCE',
    clauses: [
      {
        label: '1.1 Appointment',
        text: 'The Artist/Label appoints the Host on a non-exclusive basis to host, display, promote, stream and sell the recordings and related materials that the Artist/Label supplies and the Host accepts for publication (the "Catalogue") through riengradio.co.ke. The Artist/Label remains free to distribute the Catalogue elsewhere. Neither Party guarantees a minimum number of streams, sales, listeners or income.',
      },
      {
        label: '1.2 Licence',
        text: 'For the term of this Agreement, the Artist/Label grants the Host a non-exclusive, worldwide licence to store, reproduce, encode, display, stream, make available, distribute and sell the Catalogue through riengradio.co.ke and to promote it through the Host\'s official channels. The Host may use service providers for hosting, storage, streaming, payment and delivery only as needed to provide these services.',
      },
      {
        label: '1.3 Ownership and rights',
        text: 'The Artist/Label keeps ownership of the recordings, compositions, lyrics, artwork, names and other intellectual property in the Catalogue. The Artist/Label confirms that it owns or controls the necessary rights and has obtained all performer, producer, songwriter, sample, artwork and other third-party permissions required for the uses authorised by this Agreement.',
      },
    ],
  },
  {
    heading: '2. REVENUE, REPORTING AND PAYMENT',
    clauses: [
      {
        label: '2.1 Music Sales',
        text: '"Music Sales" means completed, paid purchases or paid access to the Catalogue through riengradio.co.ke. Advertising, sponsorships, event tickets, subscriptions, off-platform sales and other income are excluded unless the Parties add them in a written agreement.',
      },
      {
        label: '2.2 Distributable revenue',
        text: '"Distributable Music Sales Revenue" means Music Sales money actually received by the Host, less applicable sales taxes collected for a government authority, refunds, reversals and chargebacks. General operating, marketing and administrative overhead will not be deducted. A direct transaction fee may be deducted only where it is identified in the sales statement and agreed by the Parties in writing in advance.',
      },
      {
        label: '2.3 Agreed split',
        text: 'Distributable Music Sales Revenue will be allocated between the Parties in the following proportions:',
      },
      {
        label: '2.4 Statements and portal',
        text: 'The Host will provide access to the partner portal and make available a monthly statement showing sales, amounts received, refunds or chargebacks, Distributable Music Sales Revenue and each Party\'s share. Track-level and listener statistics will be shown where the platform has those records.',
      },
      {
        label: '2.5 Settlement',
        text: 'The Host will pay the Artist/Label its 65% share monthly, within seven (7) Business Days after each calendar month ends, by bank transfer or M-Pesa to the payout details the Artist/Label has supplied in writing. If those details are missing or invalid, payment will be made within seven (7) Business Days after valid details are received. A "Business Day" excludes Saturdays, Sundays and public holidays in Kenya.',
      },
      {
        label: '2.6 Questions and adjustments',
        text: 'The Artist/Label should raise any statement query in writing within fourteen (14) calendar days after the statement is made available. The Parties will review it in good faith and correct verified errors in the next practical settlement. Refunds, reversals, chargebacks and any legally required tax withholding will be reflected in the relevant statement.',
      },
    ],
  },
  {
    heading: '3. EACH PARTY\'S RESPONSIBILITIES',
    clauses: [
      {
        label: '3.1 Host responsibilities',
        text: 'The Host will use reasonable efforts to publish accepted Catalogue materials, operate the platform, provide customer access, maintain sales records and make portal statements available. The Host may carry out maintenance and security updates and does not guarantee continuous or error-free service or a particular commercial result.',
      },
      {
        label: '3.2 Artist / Label responsibilities',
        text: 'The Artist/Label will provide usable master audio files, accurate titles, artist and contributor credits, release information, artwork and current payout details. It confirms that all supplied materials and information are accurate, lawful and cleared for the uses in this Agreement, and that its signatory is authorised to bind the person or entity named in the signing record.',
      },
      {
        label: '3.3 Technical changes and complaints',
        text: 'The Host may transcode audio, format metadata and optimise artwork as reasonably needed for the platform, but will not knowingly misrepresent the Artist/Label or materially change the creative content. The Artist/Label must promptly report any rights dispute. The Host may temporarily suspend or remove affected material to address a credible rights claim, unlawful content, fraud, security risk or legal requirement, and will notify the Artist/Label where reasonably practicable.',
      },
    ],
  },
  {
    heading: '4. TERM AND TERMINATION',
    clauses: [
      {
        label: '4.1 Term',
        text: 'This Agreement begins when the Artist/Label signs electronically and continues until terminated under this section.',
      },
      {
        label: '4.2 Termination on notice',
        text: 'Either Party may end this Agreement for convenience by giving the other Party thirty (30) calendar days\' written notice.',
      },
      {
        label: '4.3 Breach and suspension',
        text: 'If a Party materially breaches this Agreement, the other Party may give written notice describing the breach and allow ten (10) Business Days to remedy it. If it is not remedied, the non-breaching Party may terminate by written notice. The Host may immediately suspend affected Catalogue material where reasonably necessary to address suspected infringement, unlawful content, fraud, a serious security risk or a legal requirement.',
      },
      {
        label: '4.4 What happens when it ends',
        text: 'When this Agreement ends, the Host will stop accepting new Catalogue sales and remove the Catalogue from public sale within five (5) Business Days, subject to legal requirements and access already purchased by customers. The Host will provide a final statement and pay undisputed amounts due within seven (7) Business Days after that statement, subject to receiving valid payout details. The Host may retain non-public backup or records for security, legal compliance and dispute resolution. Amounts and rights accrued before termination remain due.',
      },
    ],
  },
  {
    heading: '5. CONFIDENTIALITY, RIGHTS CLAIMS AND LIABILITY',
    clauses: [
      {
        label: '5.1 Confidentiality and data',
        text: 'Each Party will protect the other Party\'s non-public business information, portal credentials, sales statements and payout details. Personal data received under this Agreement may be used only for performance, payment, support, security and legal compliance, with reasonable safeguards and in accordance with applicable Kenyan data protection law.',
      },
      {
        label: '5.2 Rights claims',
        text: 'The Artist/Label is responsible for claims arising from its lack of rights or permissions in the Catalogue or its breach of the warranties in this Agreement. The Host will notify the Artist/Label of a relevant claim and provide reasonable cooperation. Neither Party may settle a claim in a way that admits liability for the other Party without that Party\'s written consent.',
      },
      {
        label: '5.3 Liability',
        text: 'To the fullest extent permitted by law, neither Party is liable to the other for indirect or consequential loss or loss of anticipated profits. This does not limit Music Sales amounts properly due, fraud, wilful misconduct, infringement or misappropriation of intellectual property, breach of confidentiality, or liability that cannot legally be excluded.',
      },
    ],
  },
  {
    heading: '6. GENERAL TERMS AND GOVERNING LAW',
    clauses: [
      {
        label: '6.1 Relationship',
        text: 'The Parties are independent contractors. This Agreement does not create an employment relationship, partnership, joint venture or authority for either Party to bind the other.',
      },
      {
        label: '6.2 Notices and changes',
        text: 'Contract notices must be sent in writing to the email address or other contact channel formally designated by the receiving Party. This Agreement is the complete agreement on the Catalogue services described here. Any change must be recorded in writing and accepted by both Parties.',
      },
      {
        label: '6.3 Governing law and disputes',
        text: 'This Agreement is governed by the laws of the Republic of Kenya. The Parties will first try in good faith to resolve a dispute through discussions between their authorised representatives for thirty (30) calendar days after written notice of the dispute. If unresolved, either Party may refer it to the competent courts in Nairobi, Kenya.',
      },
      {
        label: '6.4 Electronic signing',
        text: 'The Parties agree to use electronic records and signing for this Agreement. The Artist/Label intends its typed legal name, authority confirmation, drawn signature and express acceptance to identify the signatory and record agreement to these terms. The Host accepts by issuing this Agreement through its official signing link with its representative details prefilled. The completed PDF and signing record may be retained as evidence of execution.',
      },
    ],
  },
]

export const ELECTRONIC_ACCEPTANCE_NOTICE =
  'I confirm that I have read and understood this Agreement, am authorised to bind the person or entity named above, intend my drawn signature and typed name to be my electronic signature, and agree to sign this Agreement electronically.'
