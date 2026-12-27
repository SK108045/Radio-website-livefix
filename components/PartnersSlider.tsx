const partners = [
  {
    name: 'Equity',
    src: '/EquityBank.png',
    bgClass: 'bg-white',
    imgClass: 'h-10 sm:h-12 w-auto object-contain',
  },
  {
    name: 'Mozzart Bet',
    src: '/partners/mozzart-bet.svg',
    bgClass: 'bg-[#0d1f3c]',
    imgClass: 'h-5 sm:h-6 w-auto object-contain',
  },
  {
    name: 'Quickbet',
    src: '/partners/quickbet.svg',
    bgClass: 'bg-[#34353a]',
    imgClass: 'h-10 sm:h-12 w-auto object-contain',
  },
  {
    name: '22Bet',
    src: '/partners/22bet.svg',
    bgClass: 'bg-[#003a3b]',
    imgClass: 'h-10 sm:h-12 w-auto object-contain',
  },
]

// Repeat twice per third so each seamless -33.333% -> 0 marquee cycle fills wide viewports
const partnerGroup = [...partners, ...partners]
const marqueeTrack = [...partnerGroup, ...partnerGroup, ...partnerGroup]

export default function PartnersSlider() {
  return (
    <section
      aria-label="Our partners"
      className="relative overflow-hidden border-y border-white/10 bg-[#080808] py-7 md:py-9"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <p className="text-[10px] font-medium text-gray-500 uppercase tracking-[0.2em]">
          In good company
          <span className="text-gray-300 block mt-1 text-sm font-semibold tracking-normal normal-case">
            Our partners
          </span>
        </p>
        <ul className="sr-only">
          {partners.map((partner) => (
            <li key={partner.name}>{partner.name}</li>
          ))}
        </ul>
      </div>

      <div className="relative overflow-hidden" aria-hidden="true">
        {/* Edge fade overlays */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 sm:w-24 bg-gradient-to-r from-[#080808] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 sm:w-24 bg-gradient-to-l from-[#080808] to-transparent" />

        {/* Horizontal marquee moving left to right using .marquee-right from globals.css */}
        <div
          className="marquee-right flex w-max items-center"
          style={{ animationDuration: '35s' }}
        >
          {marqueeTrack.map((partner, index) => (
            <div
              key={`${partner.name}-${index}`}
              className={`partner-card mx-3 flex h-16 w-[180px] sm:h-[72px] sm:w-[210px] shrink-0 items-center justify-center rounded-xl border border-white/10 px-5 ${partner.bgClass}`}
            >
              <img
                src={partner.src}
                alt={partner.name}
                loading="lazy"
                className={`${partner.imgClass} max-w-full select-none`}
                draggable={false}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
