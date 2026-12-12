import { Hero } from "@/components/home/Hero";
import { Statement } from "@/components/home/Statement";
import { Services } from "@/components/home/Services";
import { Stacks } from "@/components/home/Stacks";
import { Growth } from "@/components/home/Growth";
import { Play } from "@/components/home/Play";
import { SelectedWork } from "@/components/home/SelectedWork";
import { Numbers } from "@/components/home/Numbers";
import { Testimonials } from "@/components/home/Testimonials";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { JsonLd } from "@/components/site/JsonLd";
import { testimonials, visibleFaqs } from "@/content/site";
import { pageMetadata } from "@/lib/seo";
import { personSchema, professionalServiceSchema, websiteSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "Parth Makwana | Backend developer and tech lead, Ahmedabad",
  absoluteTitle: true,
  description:
    "I build solid backends, AI tools and fast websites. Backend developer and tech lead in Ahmedabad, India: Laravel, Node.js, AI, AWS and Shopify. Taking on new freelance projects.",
  path: "/",
});

export default function Home() {
  const faqs = visibleFaqs();

  return (
    <>
      <Hero />
      <Statement />
      <Services />
      <Stacks />
      <SelectedWork />
      <Growth />
      <Numbers />
      {testimonials.length > 0 && <Testimonials />}
      <Play />
      {faqs.length > 0 && <Faq items={faqs} />}
      <FinalCta />
      <JsonLd data={[websiteSchema(), personSchema(), professionalServiceSchema()]} />
    </>
  );
}
