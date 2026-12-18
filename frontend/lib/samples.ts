export interface Sample {
  key: "restaurant" | "photographer" | "bakery" | "pottery";
  label: string;
  description: string;
  text: string;
}

export const samples: Sample[] = [
  {
    key: "bakery",
    label: "Bakery",
    description: "Cake orders for collection, a gallery, an about page and a March launch.",
    text: "We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.",
  },
  {
    key: "pottery",
    label: "Pottery studio",
    description: "Class booking, a workshop timetable, class descriptions, a possible shop and a March launch.",
    text: "We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves.",
  },
  {
    key: "restaurant",
    label: "Restaurant",
    description: "A modern site with booking soon and a menu to come.",
    text: "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.",
  },
  {
    key: "photographer",
    label: "Photographer",
    description: "A creative portfolio with photos supplied by the client.",
    text: "I run a small photography studio and need a portfolio website. I want something creative that shows my weddings and portraits. I will send the photos. I need it live before the wedding season.",
  },
];

export function sampleByKey(key: string): Sample | undefined {
  return samples.find((sample) => sample.key === key);
}

export function isSavedSample(request: string): boolean {
  const normalized = request.replace(/\s+/g, " ").trim();
  return samples.some((sample) => sample.text === normalized);
}
