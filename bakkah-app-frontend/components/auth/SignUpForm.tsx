'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { SignUpFormData } from '@/types/auth.types';
import InputField from '@/components/ui/InputField';

interface Props {
    onSubmit: (data: SignUpFormData) => Promise<void>;
    isLoading: boolean;
}

export default function SignUpForm({ onSubmit, isLoading }: Props) {
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        role: 'user' as const,
    });
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.username.trim()) newErrors.username = 'Username is required';
        if (!formData.email.trim()) newErrors.email = 'Email Address is required';
        if (!formData.phone.trim()) newErrors.phone = 'Phone Number is required';
        if (!formData.password) newErrors.password = 'Password is required';
        else if (formData.password.length < 8) newErrors.password = 'Min 8 characters required';
        else if (!/[A-Z]/.test(formData.password)) newErrors.password = 'Must contain 1 uppercase letter';
        if (!formData.confirmPassword) newErrors.confirmPassword = 'Confirm your password';
        else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (validateForm()) {
            onSubmit({
                username: formData.username,
                email: formData.email,
                phone: formData.phone,
                password: formData.password,
                role: formData.role,
            });
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="space-y-5 animate-fade-in-up">
            <div className="space-y-4">
                <InputField name="username" type="text" placeholder="User Name" value={formData.username} onChange={handleChange} error={errors.username} />
                <InputField name="email" type="email" placeholder="Email Address" value={formData.email} onChange={handleChange} error={errors.email} />
                <InputField name="phone" type="tel" placeholder="Phone Number" value={formData.phone} onChange={handleChange} error={errors.phone} />
                <InputField name="password" type="password" placeholder="Password" value={formData.password} onChange={handleChange} error={errors.password} />
                <InputField name="confirmPassword" type="password" placeholder="Confirm Password" value={formData.confirmPassword} onChange={handleChange} error={errors.confirmPassword} />
            </div>

            <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-[#1E5A7A]/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
                {isLoading && <Loader2 size={18} className="animate-spin" />}
                {isLoading ? 'Processing...' : 'Create Account'}
            </button>

            <p className="text-center text-sm text-slate-400 font-medium pt-1">
                Already have an account?{' '}
                <Link
                    href="/signin"
                    className="text-[#F43F5E] hover:text-[#38BDF8] font-bold underline decoration-2 underline-offset-4 transition-colors"
                >
                    Sign In here
                </Link>
            </p>
        </form>
    );
}