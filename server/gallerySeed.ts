import type { GalleryCatalog } from "../src/lib/galleryTypes.js";

// Empty folders verified in the club's Drive. No sample event photos are published.
export const INITIAL_GALLERY_ROOT = "1VOvQVMPCNDV1DJ_MhPxIZeXkoym8ZqKw";
export const initialGallery: GalleryCatalog = {
  connection: "pending",
  categories: [
    { id: "1YsRb1crjuZRTYi0dw0dV6Uf0IllWo7-d", name: "Infantil" },
    { id: "1q9UlabnM1JTV-C-6wc134-AKcToHEhq1", name: "Cadete" },
    { id: "1x5GvZlblb_Agd9Tl1FwDum8cx_GiyXdA", name: "Juvenil" },
    { id: "1-xFBEikdiRH2OlFe1igmgTqjMz3Z3mSS", name: "Sénior" },
  ],
  teams: [
    { id: "12-j3OB9QJ_GIUf4fzN7brihY-rxEBOdO", name: "Infantil femenino", categoryId: "1YsRb1crjuZRTYi0dw0dV6Uf0IllWo7-d" },
    { id: "1I6weLD6szK4XO_DsIzs1LV-YLIvI14Tr", name: "Cadete femenino", categoryId: "1q9UlabnM1JTV-C-6wc134-AKcToHEhq1" },
    { id: "1So0kNe4AzevFsZTgN_MsvbSAVF6E42lE", name: "Juvenil femenino", categoryId: "1x5GvZlblb_Agd9Tl1FwDum8cx_GiyXdA" },
    { id: "1U3yqNsn9axqLZMYBDhXe-za2y32zD1CE", name: "Sénior A mixto", categoryId: "1-xFBEikdiRH2OlFe1igmgTqjMz3Z3mSS" },
    { id: "1oQkx02hkGKIr2_YTbJdAACqlE7ccBHAt", name: "Sénior B mixto", categoryId: "1-xFBEikdiRH2OlFe1igmgTqjMz3Z3mSS" },
  ],
  albums: [
    { id: "1dFFmTEU93WGGVsE8_pbxetnkpstv-qoQ", name: "Jornada 01", categoryId: "1YsRb1crjuZRTYi0dw0dV6Uf0IllWo7-d", teamId: "12-j3OB9QJ_GIUf4fzN7brihY-rxEBOdO", photoCount: 0, updatedAt: null, cover: null },
    { id: "1CP5PEvBw41Kidq4FiO3XybMZdWyd25nM", name: "Jornada 01", categoryId: "1q9UlabnM1JTV-C-6wc134-AKcToHEhq1", teamId: "1I6weLD6szK4XO_DsIzs1LV-YLIvI14Tr", photoCount: 0, updatedAt: null, cover: null },
    { id: "1s9-2O3rGDas1WLhcY58xAwnCTHnbhNth", name: "Jornada 01", categoryId: "1x5GvZlblb_Agd9Tl1FwDum8cx_GiyXdA", teamId: "1So0kNe4AzevFsZTgN_MsvbSAVF6E42lE", photoCount: 0, updatedAt: null, cover: null },
    { id: "1vhZYrdZz5Af-dvJ6MHn9VguztB0oXwkD", name: "Jornada 01", categoryId: "1-xFBEikdiRH2OlFe1igmgTqjMz3Z3mSS", teamId: "1U3yqNsn9axqLZMYBDhXe-za2y32zD1CE", photoCount: 0, updatedAt: null, cover: null },
    { id: "1fybgaA3ru349rvS7q8IhKh4VQViQ1sQA", name: "Jornada 01", categoryId: "1-xFBEikdiRH2OlFe1igmgTqjMz3Z3mSS", teamId: "1oQkx02hkGKIr2_YTbJdAACqlE7ccBHAt", photoCount: 0, updatedAt: null, cover: null },
  ],
};
