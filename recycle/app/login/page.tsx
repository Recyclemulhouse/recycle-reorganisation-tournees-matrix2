import logo from '@/public/logo.svg';
import LoginForm from '@/app/ui/login-form';
import Image from 'next/image';

export default function LoginPage() {
  return (
    <main className="flex items-center justify-center md:h-screen">
      <div className="relative mx-auto flex w-full max-w-[400px] flex-col space-y-2.5 p-4 md:-mt-32">
        <div className="flex h-36 w-full items-center justify-center rounded-lg p-3">
          <div className="w-3/4 md:w-1/2">
            <Image
              src={logo}
              alt="Recycle"
              className="object-contain w-full h-auto" // pour ajuster l'image tout en gardant ses proportions
            />
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
