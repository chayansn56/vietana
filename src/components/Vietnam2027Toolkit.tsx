import React, { useState, useEffect } from 'react';
import {
  Sun,
  Calculator,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  MessageCircle,
  Plane,
  Utensils,
  Car,
  Headphones,
  Check,
  X as XIcon
} from 'lucide-react';

type TabKey = 'weather' | 'budget' | 'evisa' | 'bundle';

const RECENT_TRIPS = [
  'Family of 4 from Mumbai • 7D North + Central Vietnam • Feb 2027',
  'Couple from Bengaluru • 6D Phu Quoc + Da Nang • Mar 2027',
  'Jain Group of 8 from Ahmedabad • 8D Classic Vietnam • Jan 2027',
  'Friends (5) from Delhi • 5D Hanoi + Ha Long Bay • Apr 2027',
];

const MONTHS_2027 = [
  { m: 'Jan', north: 'Cool & Crisp (14–20°C)', central: 'Mild (20–25°C)', south: 'Dry & Sunny (25–32°C)', tag: 'Peak South', best: 'Phu Quoc, HCMC, Ninh Binh' },
  { m: 'Feb', north: 'Spring Mist (15–22°C)', central: 'Pleasant (21–26°C)', south: 'Dry & Sunny (26–33°C)', tag: 'Tết 2027', best: 'Hanoi, Da Nang, Phu Quoc' },
  { m: 'Mar', north: 'Blooming Spring (18–24°C)', central: 'Warm & Dry (23–28°C)', south: 'Sunny (27–34°C)', tag: 'Best Overall', best: 'All Regions' },
  { m: 'Apr', north: 'Warm (22–28°C)', central: 'Sunny (25–31°C)', south: 'Hot & Dry (28–35°C)', tag: 'Beach Prime', best: 'Da Nang, Hoi An, Ha Long' },
  { m: 'May', north: 'Summer Start (25–32°C)', central: 'Sunny (27–33°C)', south: 'Afternoon Showers', tag: 'Great Value', best: 'Central Beaches, Sapa' },
  { m: 'Jun', north: 'Lush Green (27–34°C)', central: 'Hot & Sunny (28–35°C)', south: 'Tropical Showers', tag: 'Summer Break', best: 'Da Nang, Ba Na Hills' },
  { m: 'Jul', north: 'Tropical (27–34°C)', central: 'Sunny (28–35°C)', south: 'Lush & Breezy', tag: 'Family Season', best: 'Hoi An, Nha Trang, Dalat' },
  { m: 'Aug', north: 'Warm (26–33°C)', central: 'Warm (27–34°C)', south: 'Tropical Showers', tag: 'Lanterns', best: 'Da Nang, Hanoi' },
  { m: 'Sep', north: 'Autumn Start (24–30°C)', central: 'Transition', south: 'Mild Showers', tag: 'Golden Rice', best: 'Sapa, Mu Cang Chai, Hanoi' },
  { m: 'Oct', north: 'Crisp Autumn (21–27°C)', central: 'Rainy Season', south: 'Clearing Up', tag: 'North Prime', best: 'Hanoi, Ha Long, Ninh Binh' },
  { m: 'Nov', north: 'Cool & Dry (18–24°C)', central: 'Improving', south: 'Dry Season Starts', tag: 'Diwali / Wedding', best: 'Hanoi, Phu Quoc, HCMC' },
  { m: 'Dec', north: 'Cool & Festive (15–21°C)', central: 'Cool (20–25°C)', south: 'Dry & Sunny (25–31°C)', tag: 'Festive Peak', best: 'Phu Quoc, HCMC, Sapa' },
];

const EVISA_ITEMS = [
  { id: 'passport', title: 'Passport Validity (6+ Months)', desc: 'Ensure your Indian passport is valid for at least 6 months beyond your Vietnam return date.' },
  { id: 'evisa', title: 'Vietnam E-Visa (90 Days / Single or Multiple)', desc: 'Apply online 2–3 weeks before travel (~$25 USD govt fee) or let VIETANA handle it end-to-end.' },
  { id: 'esim', title: 'Viettel / Vinaphone eSIM at Airport', desc: 'Instant 4G/5G data on arrival (~₹500–₹800 for 15 days). Works seamlessly with WhatsApp & Google Maps.' },
  { id: 'forex', title: 'Forex & Cash (USD + VND)', desc: 'Carry crisp USD bills or a zero-markup forex card; exchange small VND notes for street markets & tips.' },
  { id: 'fasttrack', title: 'VIP Airport Fast-Track (Optional)', desc: 'Skip 45–60 min immigration queues at Noi Bai (HAN) or Tan Son Nhat (SGN) during peak arrivals.' },
];

const BUNDLE_ROWS = [
  { feature: 'Direct / Connecting Flights from India', vietana: true, diy: 'Separate booking' },
  { feature: 'Private AC Transfers & Airport Pickups', vietana: true, diy: 'Surge-priced cabs' },
  { feature: 'Verified Indian, Veg & Jain Meal Options', vietana: true, diy: 'Hard to locate' },
  { feature: '4★ / 5★ Handpicked Hotels & Cruises', vietana: true, diy: 'Hit-or-miss reviews' },
  { feature: '24/7 On-Ground Ho Chi Minh City Support', vietana: true, diy: 'No local backup' },
];

const Vietnam2027Toolkit: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('weather');
  const [tripIdx, setTripIdx] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState(2); // March default

  // Budget estimator state
  const [travelers, setTravelers] = useState(2);
  const [nights, setNights] = useState(6);
  const [tier, setTier] = useState<'3' | '4' | '5'>('4');

  // E-visa checklist state
  const [checked, setChecked] = useState<Record<string, boolean>>({
    passport: true,
    evisa: false,
    esim: false,
    forex: false,
    fasttrack: false,
  });

  useEffect(() => {
    const id = setInterval(() => {
      setTripIdx((prev) => (prev + 1) % RECENT_TRIPS.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const perPersonPerNightINR = tier === '3' ? 5800 : tier === '4' ? 8400 : 13500;
  const totalINR = travelers * nights * perPersonPerNightINR;
  const totalUSD = Math.round(totalINR / 85);
  const vndPerInr = 300; // approx 1 INR ≈ 300 VND

  const handleWhatsAppBudget = () => {
    const msg = encodeURIComponent(
      `Hi VIETANA! I used the 2027 Budget Estimator:\n• Travelers: ${travelers}\n• Duration: ${nights} Nights\n• Hotel Tier: ${tier}-Star\n• Estimated Budget: ₹${totalINR.toLocaleString('en-IN')} (~$${totalUSD} USD)\nPlease share a custom 2027 itinerary!`
    );
    window.open(`https://wa.me/84901480242?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const toggleCheck = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeMonth = MONTHS_2027[selectedMonth];

  return (
    <section id="vietnam-2027-toolkit" className="py-16 md:py-20 bg-gradient-to-b from-stone-50 to-white border-t border-stone-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Recently Planned Trips Ticker */}
        <div className="flex items-center justify-center mb-8">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-xs sm:text-sm font-medium shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
            </span>
            <span className="font-semibold text-emerald-700">Recently Planned:</span>
            <span className="truncate max-w-[240px] sm:max-w-none">{RECENT_TRIPS[tripIdx]}</span>
          </div>
        </div>

        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-700 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>2027 Vietnam Planning Toolkit</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
            Plan Your 2027 Vietnam Trip with Clarity
          </h2>
          <p className="mt-3 text-stone-600 text-sm sm:text-base">
            Check 2027 weather by month, estimate your budget in INR &amp; VND, review E-Visa steps, and see what VIETANA handles for you.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {[
            { key: 'weather', label: '2027 Weather Guide', icon: Sun },
            { key: 'budget', label: 'INR / VND Budget', icon: Calculator },
            { key: 'evisa', label: 'E-Visa Checklist', icon: CheckCircle2 },
            { key: 'bundle', label: 'Everything Handled', icon: ShieldCheck },
          ].map(({ key, label, icon: IconComp }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key as TabKey)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-stone-900 text-white shadow-md'
                    : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                }`}
              >
                <IconComp className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Panels */}
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm p-5 sm:p-8">
          {activeTab === 'weather' && (
            <div>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2 mb-6">
                {MONTHS_2027.map((item, idx) => (
                  <button
                    key={item.m}
                    type="button"
                    onClick={() => setSelectedMonth(idx)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      selectedMonth === idx
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {item.m}
                  </button>
                ))}
              </div>

              <div className="grid md:grid-cols-4 gap-4 bg-stone-50 rounded-xl p-5 border border-stone-200/60">
                <div>
                  <span className="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold mb-2">
                    {activeMonth.tag}
                  </span>
                  <h3 className="text-xl font-bold text-stone-900">{activeMonth.m} 2027</h3>
                  <p className="text-xs text-stone-500 mt-1">Top picks: {activeMonth.best}</p>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-stone-200/60">
                  <div className="text-xs font-semibold text-stone-500 uppercase">North (Hanoi / Ha Long)</div>
                  <div className="text-sm font-bold text-stone-900 mt-1">{activeMonth.north}</div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-stone-200/60">
                  <div className="text-xs font-semibold text-stone-500 uppercase">Central (Da Nang / Hoi An)</div>
                  <div className="text-sm font-bold text-stone-900 mt-1">{activeMonth.central}</div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-stone-200/60">
                  <div className="text-xs font-semibold text-stone-500 uppercase">South (HCMC / Phu Quoc)</div>
                  <div className="text-sm font-bold text-stone-900 mt-1">{activeMonth.south}</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'budget' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-5">
                <div>
                  <div className="flex justify-between text-sm font-semibold text-stone-800 mb-1.5">
                    <span>Travelers</span>
                    <span>{travelers} {travelers === 1 ? 'Person' : 'People'}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    value={travelers}
                    onChange={(e) => setTravelers(Number(e.target.value))}
                    className="w-full accent-stone-900 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm font-semibold text-stone-800 mb-1.5">
                    <span>Trip Duration</span>
                    <span>{nights} Nights / {nights + 1} Days</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={14}
                    value={nights}
                    onChange={(e) => setNights(Number(e.target.value))}
                    className="w-full accent-stone-900 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="text-sm font-semibold text-stone-800 mb-2">Hotel &amp; Comfort Tier</div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: '3', label: '3★ Smart' },
                      { id: '4', label: '4★ Premium' },
                      { id: '5', label: '5★ Luxury' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTier(t.id as '3' | '4' | '5')}
                        className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                          tier === t.id
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-stone-900 text-white rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">
                    Estimated Land Package (2027)
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold mt-2">
                    ₹{totalINR.toLocaleString('en-IN')}
                  </div>
                  <div className="text-sm text-stone-300 mt-1">
                    Approx. ${totalUSD.toLocaleString()} USD &middot; ~{(totalINR * vndPerInr).toLocaleString()} VND
                  </div>
                  <p className="text-xs text-stone-400 mt-3 leading-relaxed">
                    Includes {tier}★ hotels, private airport &amp; city transfers, key sightseeing, and local Ho Chi Minh City support. Flights priced separately.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleWhatsAppBudget}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Estimate to WhatsApp</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'evisa' && (
            <div className="space-y-3">
              {EVISA_ITEMS.map((item) => {
                const isDone = !!checked[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className={`w-full text-left flex items-start gap-3.5 p-4 rounded-xl border transition-all cursor-pointer ${
                      isDone
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-stone-50 border-stone-200/80 hover:bg-stone-100/70'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        isDone ? 'bg-emerald-600 text-white' : 'bg-white border border-stone-300'
                      }`}
                    >
                      {isDone && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <div className={`text-sm font-bold ${isDone ? 'text-emerald-950' : 'text-stone-900'}`}>
                        {item.title}
                      </div>
                      <p className="text-xs sm:text-sm text-stone-600 mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'bundle' && (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                {[
                  { icon: Plane, label: 'Flight Guidance' },
                  { icon: Car, label: 'Private Transfers' },
                  { icon: Utensils, label: 'Indian & Jain Meals' },
                  { icon: Headphones, label: '24/7 HCMC Support' },
                ].map(({ icon: Ico, label }) => (
                  <div key={label} className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                    <Ico className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-stone-800">{label}</span>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase">
                      <th className="py-3 pr-4">What Matters</th>
                      <th className="py-3 px-4 text-emerald-700 font-bold">With VIETANA</th>
                      <th className="py-3 pl-4 text-stone-500">DIY Booking</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {BUNDLE_ROWS.map((row) => (
                      <tr key={row.feature}>
                        <td className="py-3 pr-4 font-medium text-stone-800">{row.feature}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <Check className="w-4 h-4" /> Included
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <XIcon className="w-3.5 h-3.5 text-rose-400" /> {row.diy}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Vietnam2027Toolkit;
