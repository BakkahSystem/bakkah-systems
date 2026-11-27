'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import InputField from '@/components/ui/InputField';

interface Props {
    onSubmit: (password: string) => Promise<void>;
    isLoading: boolean;
}

export default function ResetPasswordForm({ onSubmit, isLoading }: Props) {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        if (!password) newErrors.password = 'Password is required';
        else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
        else if (!/[A-Z]/.test(password)) newErrors.password = 'Must contain at least 1 uppercase letter';

        if (password !== confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (validateForm()) onSubmit(password);
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="space-y-5 animate-fade-in-up">
            <div className="space-y-4">
                <InputField
                    name="password"
                    type="password"
                    placeholder="New Password"
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                    }}
                    error={errors.password}
                />
                <InputField
                    name="confirmPassword"
                    type="password"
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                    }}
                    error={errors.confirmPassword}
                />
            </div>

            <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-[#1E5A7A] to-[#2B7A9F] hover:brightness-110 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-[#1E5A7A]/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
                {isLoading && <Loader2 size={18} className="animate-spin" />}
                {isLoading ? 'Updating Password...' : 'Reset Password'}
            </button>
        </form>
    );
}