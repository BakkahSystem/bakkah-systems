import { Code2 } from 'lucide-react';
import { AdminContactService } from '@/services/admin.service';
import ServicePageTemplate from '@/components/services/ServicePageTemplate';

export const revalidate = 60;

export default async function FullStackServicePage() {
    const contactInfo = await AdminContactService.getPublicContact('fullstack');

    return (
        <ServicePageTemplate
            badge="Technology Services"
            title="Full Stack Web Development"
            subtitle="We build scalable, highly responsive, and secure web applications. From front-end interfaces to complex back-end architectures, our expert team has you covered."
            expertiseTitle="A brilliant team ready to build your dream website."
            expertiseDescription={
                <>
                    At <strong className="text-slate-200">Bakkah Systems</strong>, we take pride in our elite team of software engineers. Whether you need a corporate website, a complex e-commerce platform, or a custom SaaS product, we have the technical prowess to deliver.
                </>
            }
            features={[
                'Custom Web Applications',
                'API Development & Integration',
                'High Performance & Security',
                'Scalable Cloud Architecture',
            ]}
            visualIcon={<Code2 size={46} strokeWidth={1.5} />}
            visualTitle="Modern Tech Stack"
            visualSubtitle="Any Technology You Want"
            workflowTitle="How We Work"
            workflowSteps={[
                {
                    number: '1',
                    title: 'Planning & UI/UX',
                    description: 'Understanding your vision and designing a seamless user experience.',
                    accent: 'blue',
                },
                {
                    number: '2',
                    title: 'Development',
                    description: 'Writing clean, maintainable code using cutting-edge technologies.',
                    accent: 'crimson',
                },
                {
                    number: '3',
                    title: 'Testing & Launch',
                    description: 'Rigorous testing for security and performance before going live.',
                    accent: 'emerald',
                },
            ]}
            contactTitle="Contact The Tech Team"
            contactInfo={contactInfo}
        />
    );
}