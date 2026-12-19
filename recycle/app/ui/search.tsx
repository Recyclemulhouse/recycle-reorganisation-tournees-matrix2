'use client'
import React, { useState } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';

const Search = ({ placeholder, onSearch }: { placeholder: string, onSearch: (term: string) => void }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearch = (term: string) => {

    setSearchTerm(term);
    onSearch(term);
  };

  return (
    <div className="relative flex flex-1 flex-shrink-0  ">
      <input
        className="peer block w-full rounded-md border border-gray-200 py-[9px] pl-10 text-sm outline-2 placeholder:text-gray-500"
        placeholder={placeholder}
        value={searchTerm}
        onChange={(e) => handleSearch(e.target.value)}
      />
      <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 peer-focus:text-gray-900" />
    </div>
  );
};

export default Search;
