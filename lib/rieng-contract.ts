export const CONTRACT_VERSION = '2026-12-30-v1'

export const CONTRACT_TITLE = 'Music Hosting & Revenue-Sharing Agreement'
export const CONTRACT_SUBTITLE = 'Digital Music Hosting & Distribution'

export const HOST_NAME = 'RiengRadio'
export const HOST_URL = 'https://www.riengradio.co.ke'
export const HOST_REPRESENTATIVE = 'Bura Owino'
export const HOST_REPRESENTATIVE_TITLE = 'Chief Executive Officer'

export const REVENUE_SHARES = [
  { party: 'BoomGang', role: 'Music owner / artist / label supplying the Catalog', share: '65%' },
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
    description: 'The artist, label or music collective known as BoomGang, acting through the authorised signatory who completes the signing record (the "Artist/Label").',
  },
] as const

export const CONTRACT_OPENING =
  'This Music Hosting & Revenue-Sharing Agreement (the "Agreement") sets out the terms on which the Host will host, promote, stream and sell the Artist/Label\'s submitted music catalogue through riengradio.co.ke. The Host and the Artist/Label are each a "Party" and together the "Parties".'

export const CONTRACT_SECTIONS: ContractSection[] = [
  {
    heading: '1. APPOINTMENT, SCOPE AND LICENCE',
    clauses: [
      { label: '1.1 Appointment', text: 'The Artist/Label appoints the Host, on a non-exclusive basis, to host, display, promote, stream and sell the music recordings and related materials that the Artist/Label submits and the Host accepts for publication (the "Catalog") through riengradio.co.ke.' },
      { label: '1.2 Limited licence', text: 'For the Term, the Artist/Label grants the Host a non-exclusive, royalty-bearing, worldwide licence to reproduce, encode, store, display, stream, make available, distribute and sell the Catalog through riengradio.co.ke and to promote the Catalog through the Host\'s official channels. The licence is limited to operating and marketing the Catalog on the platform. It does not transfer ownership of any intellectual property.' },
      { label: '1.3 Technical service providers', text: 'The Host may allow its hosting, streaming, storage, payment and delivery service providers to process the Catalog only to the extent reasonably necessary to provide the services described in this Agreement. Those providers receive no independent right to exploit the Catalog.' },
      { label: '1.4 Content delivery', text: 'The Artist/Label will supply properly labelled master audio files, accurate track titles, artist and contributor credits, release information, artwork and any other materials reasonably requested for publication. The Artist/Label is responsible for the accuracy, completeness and lawful use of everything it supplies.' },
      { label: '1.5 Non-exclusivity and no minimum guarantee', text: 'The Artist/Label remains free to distribute and license the Catalog elsewhere. Neither Party promises a minimum number of streams, listeners, sales or income, and the Host does not guarantee uninterrupted availability or a particular commercial result.' },
    ],
  },
  {
    heading: '2. REVENUE SHARING AND PAYMENTS',
    clauses: [
      { label: '2.1 Covered sales', text: '"Music Sales" means completed, paid transactions for the purchase or paid access to the Catalog through riengradio.co.ke. Advertising, sponsorships, event tickets, subscriptions, off-platform sales and other revenue are excluded unless the Parties expressly include them in a written amendment.' },
      { label: '2.2 Revenue calculation', text: '"Distributable Music Sales Revenue" means the amounts actually received by the Host for completed Music Sales, excluding sales taxes collected for payment to a government authority and amounts refunded, reversed or charged back. No general operating, marketing or administrative overhead will be deducted before the revenue split. Any transaction-specific deduction must be separately identified in the sales statement and agreed in writing by the Parties before it is applied.' },
      { label: '2.3 Agreed split', text: 'Distributable Music Sales Revenue will be allocated strictly as follows:' },
      { label: '2.4 Monthly statements', text: 'The Host will make sales information available through the partner portal and provide a monthly statement showing completed sales by track where available, units sold, amounts collected, taxes, refunds or chargebacks, Distributable Music Sales Revenue and each Party\'s share.' },
      { label: '2.5 Settlement schedule and payment method', text: 'The Host will calculate and remit the Artist/Label\'s 65% share monthly, within seven (7) Business Days after the end of each calendar month. Payment will be made by bank transfer or M-Pesa to the payout account or number that the Artist/Label has designated to the Host in writing. The Artist/Label must keep its payout details accurate and notify the Host of any change. If valid payout details have not been supplied, the amount due will remain payable and will be remitted within seven (7) Business Days after the Host receives valid details. A "Business Day" is a day other than a Saturday, Sunday or public holiday in Kenya.' },
      { label: '2.6 Taxes and adjustments', text: 'Each Party is responsible for taxes imposed on its own income or share. The Host may make a deduction or withholding required by applicable law and will identify that deduction in the relevant statement. Refunds, reversals and chargebacks will be reflected transparently in the portal ledger and the next settlement statement.' },
    ],
  },
  {
    heading: '3. PORTAL STATISTICS AND TRANSPARENCY',
    clauses: [
      { label: '3.1 Reported metrics', text: 'The Host will provide the Artist/Label with access to the partner portal at riengradio.co.ke. Subject to the data available to the platform, the portal will show Music Sales units, gross amounts collected, refunds and chargebacks, the Artist/Label\'s 65% earnings, the Host\'s 35% share and relevant listener or performance metrics.' },
      { label: '3.2 Direct access and credentials', text: 'The Host will provide login credentials or another access method for the Artist/Label\'s nominated representative. The Artist/Label must keep credentials confidential, limit access to authorised persons and promptly notify the Host of suspected unauthorised access.' },
      { label: '3.3 Queries and discrepancies', text: 'The Artist/Label may raise a discrepancy in a monthly statement in writing within fourteen (14) calendar days after the statement is made available. The Parties will review the underlying records in good faith and correct any verified error in the next practical settlement. An item not disputed within that period will be treated as accepted for routine reconciliation, without excluding correction of fraud or an evident clerical error.' },
    ],
  },
  {
    heading: '4. OWNERSHIP, CLEARANCES AND WARRANTIES',
    clauses: [
      { label: '4.1 Retained ownership', text: 'The Artist/Label retains all ownership of the sound recordings, master files, compositions, lyrics, artwork, names and other intellectual property in the Catalog. No assignment or transfer of copyright or ownership is made to the Host under this Agreement.' },
      { label: '4.2 Rights clearance', text: 'The Artist/Label warrants that it owns or controls, and has obtained all permissions, consents, licences and releases necessary to grant the rights in this Agreement and to authorise the Host to use the Catalog as described. This includes rights relating to featured performers, producers, songwriters, samples, artwork and other third-party material.' },
      { label: '4.3 Accuracy and lawful content', text: 'The Artist/Label warrants that the information and materials it supplies are accurate, are not knowingly misleading, do not unlawfully infringe another person\'s rights and may lawfully be offered to the public. The signatory warrants that they are authorised to enter into this Agreement for the Artist/Label.' },
      { label: '4.4 Complaints and takedowns', text: 'The Artist/Label will promptly notify the Host of any rights dispute, restriction or claim affecting the Catalog. The Host may temporarily suspend or remove affected material where reasonably necessary to respond to a credible rights complaint, comply with law, protect users or secure the platform. The Host will notify the Artist/Label where reasonably practicable.' },
    ],
  },
  {
    heading: '5. HOSTING AND PLATFORM RESPONSIBILITIES',
    clauses: [
      { label: '5.1 Platform services', text: 'The Host will use commercially reasonable efforts to publish accepted Catalog materials, keep the platform operational, provide buyer access, maintain sales records and make the agreed portal information available. The Host may schedule maintenance, security updates and service changes as reasonably required.' },
      { label: '5.2 Availability', text: 'The Host does not warrant that the website, portal or streaming service will be continuously available, error-free or compatible with every device or network. The Host will use reasonable efforts to address material service interruptions but is not responsible for failures caused by internet providers, payment networks, hosting providers, force majeure events or circumstances outside its reasonable control.' },
      { label: '5.3 Editorial and technical presentation', text: 'The Host may format metadata, transcode audio, generate technical playback versions and resize or optimise artwork as reasonably required for the platform. The Host will not knowingly misrepresent the Artist/Label or materially alter the creative content of the Catalog without the Artist/Label\'s written approval.' },
    ],
  },
  {
    heading: '6. TERM, SUSPENSION AND TERMINATION',
    clauses: [
      { label: '6.1 Effective Date and term', text: 'This Agreement takes effect on the date and time the Artist/Label completes the electronic signing process described below (the "Effective Date") and continues until terminated under this section.' },
      { label: '6.2 Termination on notice', text: 'Either Party may terminate this Agreement for convenience by giving the other Party thirty (30) calendar days\' written notice.' },
      { label: '6.3 Material breach', text: 'Either Party may terminate this Agreement by written notice if the other Party commits a material breach and fails to remedy it within ten (10) Business Days after receiving written notice describing the breach. If the breach cannot reasonably be remedied, termination may take effect immediately.' },
      { label: '6.4 Immediate suspension or termination', text: 'The Host may immediately suspend affected Catalog materials, and may terminate this Agreement by written notice, where reasonably necessary because of suspected unlawful content, a credible intellectual-property claim, fraud, a material security risk, a legal requirement or conduct that creates a material risk to users or the platform.' },
      { label: '6.5 Wind-down and final settlement', text: 'On termination, the Host will stop accepting new sales of the Catalog and remove it from public sale within five (5) Business Days, subject to legal, technical and already-paid customer access requirements. The Host will provide a final statement and pay undisputed Music Sales amounts due to the Artist/Label within seven (7) Business Days after that statement, subject to receipt of valid payout details. The Host may retain non-public copies only as needed for backup, security, legal compliance, dispute resolution or to honour access already purchased by customers; retained copies may not be used for new sales or promotion.' },
      { label: '6.6 Accrued rights', text: 'Termination does not affect rights or payment obligations accrued before termination, a claim arising from an earlier breach, or provisions which by their nature are intended to continue after termination.' },
    ],
  },
  {
    heading: '7. CONFIDENTIALITY AND PERSONAL DATA',
    clauses: [
      { label: '7.1 Confidential information', text: 'Each Party will protect non-public business information received from the other Party, including portal credentials, payout details, non-public sales reports and confidential commercial terms. A Party may disclose such information to its professional advisers or personnel who need it and are subject to confidentiality duties, or where disclosure is required by law.' },
      { label: '7.2 Personal data', text: 'Each Party will handle personal data obtained under this Agreement only for legitimate purposes connected with performance, payment, support, security, legal compliance or the exercise of rights under this Agreement. Each Party will use reasonable safeguards, limit access to persons who need the information and comply with applicable Kenyan data protection law.' },
      { label: '7.3 Security incidents', text: 'A Party that becomes aware of a personal-data or credential incident materially affecting the other Party or the services will notify the other Party without undue delay and reasonably cooperate on containment and any legally required response.' },
    ],
  },
  {
    heading: '8. LIABILITY AND INDEMNITY',
    clauses: [
      { label: '8.1 Excluded loss', text: 'To the fullest extent permitted by law, neither Party will be liable to the other for indirect, special, incidental or consequential loss, or loss of anticipated profits, arising out of this Agreement. This exclusion does not limit payment amounts properly due under the revenue-sharing terms.' },
      { label: '8.2 Exceptions', text: 'Nothing in this Agreement excludes or limits liability for fraud, wilful misconduct, death or personal injury caused by negligence, breach of confidentiality, infringement or misappropriation of intellectual property, or any liability which cannot lawfully be excluded or limited.' },
      { label: '8.3 Catalog rights claims', text: 'The Artist/Label will be responsible for third-party claims arising from an alleged lack of rights, permissions or clearances in the Catalog or from the Artist/Label\'s breach of its warranties. The Host will promptly notify the Artist/Label of a claim and provide reasonable cooperation. The Artist/Label may not settle a claim in a manner that admits fault on behalf of the Host or imposes an obligation on the Host without the Host\'s prior written consent.' },
    ],
  },
  {
    heading: '9. GENERAL AND ELECTRONIC EXECUTION',
    clauses: [
      { label: '9.1 Independent parties', text: 'The Parties are independent contractors. Nothing in this Agreement creates a partnership, employment relationship, joint venture, agency or authority for either Party to bind the other.' },
      { label: '9.2 Notices', text: 'A notice under this Agreement must be in writing and sent to the email address or other contact channel that the receiving Party has formally designated to the other Party for contractual notices. A notice is treated as received when delivery is acknowledged or otherwise confirmed, excluding an automated delivery-failure notice.' },
      { label: '9.3 Changes and entire agreement', text: 'This Agreement contains the entire agreement between the Parties about hosting and selling the Catalog through riengradio.co.ke and replaces prior discussions on that subject. Any amendment must be in writing and accepted by both Parties, including by an electronic record that identifies the amendment and the Parties\' agreement.' },
      { label: '9.4 Assignment and severability', text: 'Neither Party may assign this Agreement without the other Party\'s prior written consent, except that the Host may transfer it as part of a genuine restructuring or transfer of the platform business where the successor assumes the Host\'s obligations. If a provision is unenforceable, it will be adjusted only to the extent necessary and the remaining provisions will continue in effect.' },
      { label: '9.5 Electronic records and counterparts', text: 'The Parties agree to use electronic records and an electronic signing process for this Agreement. The Artist/Label intends the drawn electronic signature, typed name, confirmation of authority and express acceptance submitted through the signing page to identify the signatory and record approval of this Agreement. The Host issues this Agreement under the prefilled representative details below and confirms its acceptance of these terms. The Parties may retain and rely on the completed electronic PDF and associated signing record as evidence of execution.' },
    ],
  },
  {
    heading: '10. GOVERNING LAW AND DISPUTE RESOLUTION',
    clauses: [
      { label: '10.1 Governing law', text: 'This Agreement is governed by the laws of the Republic of Kenya.' },
      { label: '10.2 Good-faith resolution', text: 'The Parties will first attempt to resolve any dispute arising from this Agreement through good-faith discussions between their authorised representatives for a period of thirty (30) calendar days after one Party gives written notice of the dispute.' },
      { label: '10.3 Courts', text: 'If the dispute is not resolved through those discussions, either Party may refer it to the competent courts of Kenya sitting in Nairobi, subject to any mandatory jurisdiction rules.' },
    ],
  },
]

export const ELECTRONIC_ACCEPTANCE_NOTICE =
  'By completing the signing process, the BoomGang signatory confirms that they have read this Agreement, understand its terms, are authorised to bind BoomGang, intend the drawn signature and typed name to be their electronic signature, and agree to conduct this transaction electronically.'
