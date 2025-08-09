import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageSquare, Mail, Phone, HelpCircle, Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const FeedbackSupport = () => {
  return (
    <div className="space-y-6 max-w-3xl mx-auto py-10">
      <h2 className="text-2xl font-bold text-card-foreground mb-4">About This Website</h2>
      <p className="text-base text-muted-foreground mb-4">
        Welcome to EPICAL LAYOUTS PVT LTD's employee portal. This website is designed to streamline HR, payroll, and support processes for all employees and administrators. Here, you can manage your leave requests, view payslips, raise tickets, and access important company resources.
      </p>
      <p className="text-base text-muted-foreground mb-4">
        Our goal is to provide a seamless and user-friendly experience for handling all your workplace needs. Whether you need to apply for leave, download documents, or get help from support, everything is available in one place.
      </p>
      <p className="text-base text-muted-foreground mb-4">
        For any technical issues, feedback, or suggestions, please reach out to our support team at <span className="font-semibold">support@epicallayouts.com</span>. We value your input and strive to continuously improve our platform.
      </p>
      <p className="text-base text-muted-foreground">
        Thank you for being a part of EPICAL LAYOUTS. We hope this portal helps you stay productive and connected!
      </p>
    </div>
  );
};

export default FeedbackSupport;