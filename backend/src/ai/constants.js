// Năm tiêu chí chấm điểm và điểm tối đa (tổng = 100)
export const CRITERIA = [
  { key: 'scoreKnowledge', label: 'Kiến thức', max: 30 },
  { key: 'scoreLogic', label: 'Tư duy & logic', max: 20 },
  { key: 'scoreCommunication', label: 'Giao tiếp', max: 20 },
  { key: 'scoreConfidence', label: 'Tự tin', max: 15 },
  { key: 'scorePractical', label: 'Tính thực tế', max: 15 },
];

export const POSITIONS = ['Backend', 'Frontend', 'Data Analyst', 'Tester', 'Fullstack', 'Mobile'];
export const LEVELS = ['Fresher', 'Junior', 'Senior'];
export const TYPES = ['HR', 'Technical', 'Behavioral', 'English'];
export const LANGUAGES = ['vi', 'en'];
export const TYPE_LANGUAGES = { HR: 'vi', Technical: 'vi', Behavioral: 'vi', English: 'en' };

export function languageOfType(type) {
  return TYPE_LANGUAGES[type] || 'vi';
}
