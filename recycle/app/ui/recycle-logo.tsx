import logo from '@/public/logo.svg';
import Image from 'next/image';
import montserrat from '@/app/ui/fonts';

export default function RecycleLogo() {
  return (
    <div
      className={`${montserrat.className} flex flex-row items-center leading-none text-white`}
    >
      <div className="flex items-center justify-center w-full  ">
        <Image  src={logo} alt="Recycle" />
      </div>
      
    </div>
  );
}
