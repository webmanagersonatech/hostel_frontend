export default function Footer() {
  return (
    <footer className="px-6 py-5 text-center">
      <p className="text-xs text-slate-400 dark:text-gray-500">
        © {new Date().getFullYear()} Hostel Management — All Rights Reserved
      </p>
    </footer>
  );
}
