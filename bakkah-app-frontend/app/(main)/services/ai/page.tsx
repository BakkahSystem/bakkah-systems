import { Cpu } from 'lucide-react';
import { AdminContactService } from '@/services/admin.service';
import ServicePageTemplate from '@/components/services/ServicePageTemplate';

export const revalidate = 60;

export default async function AIServicePage() {
    const contactInfo = await AdminContactService.getPublicContact('ai');

    return (
        <ServicePageTemplate
            badge="Artificial Intelligence"
            title="AI & Machine Learning Solutions"
            subtitle="Integrate advanced artificial intelligence, predictive machine learning models, and smart automation directly into your business operations."
            expertiseTitle="Empowering your business with smart technology."
            expertiseDescription={
                <>
                    At <strong className="text-slate-200">Bakkah Systems</strong>, our AI engineers specialize in turning complex data into actionable insights. We build intelligent systems that learn, adapt, and drive growth for your enterprise.
                </>
            }
            features={[
                'Predictive Analytics & Big Data',
                'Natural Language Processing (NLP)',
                'Computer Vision Systems',
                'Intelligent Process Automation',
            ]}
            visualIcon={<Cpu size={46} strokeWidth={1.5} />}
            visualTitle="Smart AI Models"
            visualSubtitle="Tailored for Your Industry"
            workflowTitle="How We Implement AI"
            workflowSteps={[
                {
                    number: '1',
                    title: 'Data Strategy',
                    description: 'Analyzing your data infrastructure and defining AI objectives.',
                    accent: 'blue',
                },
                {
                    number: '2',
                    title: 'Model Training',
                    description: 'Building and training custom machine learning algorithms.',
                    accent: 'crimson',
                },
                {
                    number: '3',
                    title: 'Deployment',
                    description: 'Seamlessly integrating AI models into your production environment.',
                    accent: 'emerald',
                },
            ]}
            contactTitle="Contact The AI Team"
            contactInfo={contactInfo}
        />
    );
}