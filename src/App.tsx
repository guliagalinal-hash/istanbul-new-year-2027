import { useSite } from './context';
import { Header, Hero, TourFacts } from './components/Top';
import { Included, NewYearNight, Itinerary, Extras, PriceBlock, Departures, Conditions, ContactCard, Footer, StickyCta } from './components/Sections';
import { InquiryModal } from './components/InquiryModal';
import { CookieConsent } from './components/CookieConsent';

export function App() {
  const { t } = useSite();
  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <Header />
      <main id="main">
        <Hero />
        <TourFacts />
        <Included />
        <NewYearNight />
        <Itinerary />
        <Extras />
        <PriceBlock />
        <Departures />
        <Conditions />
        <ContactCard />
      </main>
      <Footer />
      <StickyCta />
      <InquiryModal />
      <CookieConsent />
    </>
  );
}
