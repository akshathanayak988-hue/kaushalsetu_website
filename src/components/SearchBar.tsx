import { Search } from 'lucide-react';

interface Props {
  skill: string;
  city: string;
  onSkillChange: (v: string) => void;
  onCityChange: (v: string) => void;
  onSubmit: () => void;
  placeholder?: string;
}

export default function SearchBar({ skill, city, onSkillChange, onCityChange, onSubmit, placeholder }: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          value={skill}
          onChange={(e) => onSkillChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
          placeholder={placeholder || 'Search by skill (e.g., Electrician)'}
          className="input-field pl-10"
        />
      </div>
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
          placeholder="City (e.g., Moodbidri)"
          className="input-field pl-10"
        />
      </div>
      <button onClick={onSubmit} className="btn-primary sm:w-auto">
        <Search className="h-4 w-4" /> Search
      </button>
    </div>
  );
}
