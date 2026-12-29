// Shared checks for the January 1, 2027 state legislature changeover.
import { R, AT } from "./state-leg-harness.mjs";
import vm from "node:vm";

// January 1, 2027 changeover. Only these listed rows and boards changed in that
// later pass. d85efd9fd is main immediately before the changeover; every other
// row and board is still compared with this suite's original baseline.
// [name, office, state, district, party]
const NEW_ROWS_2027 = {
  "aaron_john_currin_ky": ["Aaron John Currin","Kentucky State Representative","Kentucky","HD 65","D"],
  "abby_christine_foster_nm": ["Abby Christine Foster","New Mexico State Representative","New Mexico","District 27","D"],
  "aber_kawas_ny": ["Aber Kawas","New York State Senator","New York","SD 12","D"],
  "adam_l_bojak_ny": ["Adam L. Bojak","New York State Assembly Member","New York","District 149","D"],
  "adam_peters_ia": ["Adam Peters","Iowa State Representative","Iowa","HD 97","D"],
  "almaria_baker_ky": ["Almaria Baker","Kentucky State Representative","Kentucky","HD 28","D"],
  "amy_tagliareni_ia": ["Amy Tagliareni","Iowa State Representative","Iowa","HD 42","D"],
  "amy_taylor_north_nc": ["Amy Taylor North","North Carolina State Representative","North Carolina","HD 74","D"],
  "andrea_r_reeb_nm": ["Andrea R Reeb","New Mexico State Representative","New Mexico","District 64","R"],
  "andrew_fitzgerald_ia": ["Andrew Fitzgerald","Iowa State Representative","Iowa","HD 98","D"],
  "april_cook_nc": ["April Cook","North Carolina State Senator","North Carolina","SD 34","D"],
  "april_montgomery_nc": ["April Montgomery","North Carolina State Representative","North Carolina","HD 51","I"],
  "austin_stubbs_ia": ["Austin Stubbs","Iowa State Representative","Iowa","HD 45","R"],
  "beau_klaver_ia": ["Beau Klaver","Iowa State Representative","Iowa","HD 55","R"],
  "becky_wydysh_ny": ["Becky Wydysh","New York State Assembly Member","New York","District 145","R"],
  "ben_mudd_ky": ["Ben Mudd","Kentucky State Senator","Kentucky","SD 14","R"],
  "ben_weber_oh": ["Ben Weber","Ohio State Representative","Ohio","HD 86","R"],
  "bob_j_stevenson_ut": ["Bob J Stevenson","Utah State Representative","UT District 16",null,"R"],
  "brian_romero_ny": ["Brian Romero","New York State Assembly Member","New York","District 34","D"],
  "caleb_stidham_oh": ["Caleb Stidham","Ohio State Representative","Ohio","HD 89","R"],
  "caroline_eason_nc": ["Caroline Eason","North Carolina State Representative","North Carolina","HD 110","R"],
  "cassie_blausey_ky": ["Cassie Blausey","Kentucky State Representative","Kentucky","HD 29","D"],
  "charity_martin_king_oh": ["Charity Martin King","Ohio State Representative","Ohio","HD 2","D"],
  "charlie_wallin_nc": ["Charlie Wallin","North Carolina State Representative","North Carolina","HD 93","D"],
  "chris_bishopp_nc": ["Chris Bishopp","North Carolina State Representative","North Carolina","HD 82","D"],
  "chriselle_verene_martinez_nm": ["Chriselle Verene Martinez","New Mexico State Representative","New Mexico","District 57","D"],
  "christian_celeste_tate_ny": ["Christian Celeste Tate","New York State Assembly Member","New York","District 54","D"],
  "christian_furman_ky": ["Christian Furman","Kentucky State Senator","Kentucky","SD 6","D"],
  "christina_m_hagan_oh": ["Christina M. Hagan","Ohio State Representative","Ohio","HD 48","R"],
  "claire_kempner_nc": ["Claire Kempner","North Carolina State Representative","North Carolina","HD 9","D"],
  "clancy_baucom_nc": ["Clancy Baucom","North Carolina State Representative","North Carolina","HD 55","R"],
  "cole_cuzick_ky": ["Cole Cuzick","Kentucky State Representative","Kentucky","HD 63","R"],
  "craig_g_herskowitz_ny": ["Craig G. Herskowitz","New York State Assembly Member","New York","District 12","D"],
  "craig_s_riedel_oh": ["Craig S. Riedel","Ohio State Senator","Ohio","SD 1","R"],
  "d_j_johnson_ky": ["D. J. Johnson","Kentucky State Representative","Kentucky","HD 13","R"],
  "dan_norton_ny": ["Dan Norton","New York State Assembly Member","New York","District 123","D"],
  "dani_ollenburg_ia": ["Dani Ollenburg","Iowa State Representative","Iowa","HD 60","R"],
  "daniel_konstantopoulos_ky": ["Daniel Konstantopoulos","Kentucky State Representative","Kentucky","HD 73","R"],
  "daquan_neal_oh": ["Daquan Neal","Ohio State Representative","Ohio","HD 39","D"],
  "darrell_billings_ky": ["Darrell Billings","Kentucky State Representative","Kentucky","HD 91","R"],
  "darren_armstrong_nc": ["Darren Armstrong","North Carolina State Representative","North Carolina","HD 79","R"],
  "david_f_charles_ky": ["David F. Charles","Kentucky State Representative","Kentucky","HD 74","R"],
  "david_j_fournier_oh": ["David J. Fournier","Ohio State Representative","Ohio","HD 44","D"],
  "david_l_mooney_nm": ["David L Mooney","New Mexico State Representative","New Mexico","District 38","D"],
  "david_orkin_ny": ["David Orkin","New York State Assembly Member","New York","District 38","D"],
  "david_siffert_ny": ["David Siffert","New York State Assembly Member","New York","District 66","D"],
  "davida_russell_oh": ["Davida Russell","Ohio State Representative","Ohio","HD 18","D"],
  "dawn_marie_d_kuhn_ny": ["Dawn Marie D. Kuhn","New York State Assembly Member","New York","District 7","R"],
  "devin_r_lander_ny": ["Devin R. Lander","New York State Senator","New York","SD 43","D"],
  "diana_i_ayala_ny": ["Diana I. Ayala","New York State Assembly Member","New York","District 68","D"],
  "drew_stensland_ia": ["Drew Stensland","Iowa State Representative","Iowa","HD 75","D"],
  "e_christopher_murray_ny": ["E. Christopher Murray","New York State Senator","New York","SD 1","D"],
  "eli_northrup_ny": ["Eli Northrup","New York State Assembly Member","New York","District 69","D"],
  "elma_hairston_nc": ["Elma Hairston","North Carolina State Representative","North Carolina","HD 59","D"],
  "eon_huntley_ny": ["Eon Huntley","New York State Assembly Member","New York","District 56","D"],
  "eric_armstrong_ia": ["Eric Armstrong","Iowa State Representative","Iowa","HD 20","D"],
  "eugene_miller_oh": ["Eugene Miller","Ohio State Representative","Ohio","HD 20","D"],
  "evonne_s_hopkins_nc": ["Evonne S. Hopkins","North Carolina State Representative","North Carolina","HD 35","D"],
  "frank_jereis_ny": ["Frank Jereis","New York State Assembly Member","New York","District 90","D"],
  "george_dobbins_ny": ["George Dobbins","New York State Assembly Member","New York","District 130","R"],
  "greg_edds_nc": ["Greg Edds","North Carolina State Representative","North Carolina","HD 76","R"],
  "heather_a_scribner_ny": ["Heather A. Scribner","New York State Assembly Member","New York","District 118","R"],
  "heather_scott_ellison_nm": ["Heather Scott Ellison","New Mexico State Representative","New Mexico","District 4","R"],
  "heather_sievers_ia": ["Heather Sievers","Iowa State Representative","Iowa","HD 40","D"],
  "hollie_arlene_zajicek_ia": ["Hollie Arlene Zajicek","Iowa State Senator","Iowa","SD 11","R"],
  "ian_baltutis_nc": ["Ian Baltutis","North Carolina State Representative","North Carolina","HD 63","D"],
  "ian_phillips_ny": ["Ian Phillips","New York State Assembly Member","New York","District 126","D"],
  "illapa_sairitupac_ny": ["Illapa Sairitupac","New York State Assembly Member","New York","District 65","D"],
  "ivette_muhammad_ia": ["Ivette Muhammad","Iowa State Representative","Iowa","HD 33","D"],
  "j_noah_spinner_oh": ["J. Noah Spinner","Ohio State Representative","Ohio","HD 31","D"],
  "jacob_welper_ia": ["Jacob Welper","Iowa State Representative","Iowa","HD 59","D"],
  "jake_johnson_nc": ["Jake Johnson","North Carolina State Representative","North Carolina","HD 113","R"],
  "james_d_gailliard_nc": ["James D. Gailliard","North Carolina State Senator","North Carolina","SD 11","D"],
  "james_m_jimmy_rogers_nc": ["James M. (Jimmy) Rogers","North Carolina State Representative","North Carolina","HD 118","R"],
  "janene_ackles_nc": ["Janene Ackles","North Carolina State Representative","North Carolina","HD 43","D"],
  "jason_sandholdt_ia": ["Jason Sandholdt","Iowa State Representative","Iowa","HD 37","R"],
  "jason_sherer_ia": ["Jason Sherer","Iowa State Representative","Iowa","HD 15","R"],
  "jeff_kulmatycki_ia": ["Jeff Kulmatycki","Iowa State Senator","Iowa","SD 13","R"],
  "jeffrey_a_mcclain_oh": ["Jeffrey A. McClain","Ohio State Representative","Ohio","HD 87","R"],
  "jen_wiles_nc": ["Jen Wiles","North Carolina State Representative","North Carolina","HD 75","D"],
  "jennifer_hardin_ky": ["Jennifer Hardin","Kentucky State Representative","Kentucky","HD 33","D"],
  "jennifer_kirkman_ia": ["Jennifer Kirkman","Iowa State Representative","Iowa","HD 99","D"],
  "jesse_styles_oh": ["Jesse Styles","Ohio State Representative","Ohio","HD 57","R"],
  "jessica_jess_rivera_nc": ["Jessica (Jess) Rivera","North Carolina State Senator","North Carolina","SD 4","D"],
  "jill_alesch_ia": ["Jill Alesch","Iowa State Representative","Iowa","HD 43","D"],
  "jim_weatherup_ny": ["Jim Weatherup","New York State Assembly Member","New York","District 120","R"],
  "joe_stutting_ia": ["Joe Stutting","Iowa State Senator","Iowa","SD 35","R"],
  "joey_cohen_saban_ny": ["Joey Cohen-Saban","New York State Assembly Member","New York","District 45","D"],
  "john_a_boccieri_oh": ["John A Boccieri","Ohio State Representative","Ohio","HD 58","D"],
  "jonathan_r_bradner_oh": ["Jonathan R. Bradner","Ohio State Representative","Ohio","HD 29","D"],
  "joseph_redmon_ky": ["Joseph Redmon","Kentucky State Representative","Kentucky","HD 27","R"],
  "joshua_p_slaughter_ny": ["Joshua P. Slaughter","New York State Assembly Member","New York","District 3","D"],
  "joyce_xiaoqiong_xie_ny": ["Joyce Xiaoqiong Xie","New York State Assembly Member","New York","District 49","D"],
  "keith_glienke_ia": ["Keith Glienke","Iowa State Representative","Iowa","HD 5","R"],
  "kenya_wade_ky": ["Kenya Wade","Kentucky State Representative","Kentucky","HD 44","D"],
  "kevin_g_jones_ky": ["Kevin G. Jones","Kentucky State Representative","Kentucky","HD 52","R"],
  "kim_keiserman_ny": ["Kim Keiserman","New York State Assembly Member","New York","District 16","D"],
  "krista_l_allison_oh": ["Krista L Allison","Ohio State Representative","Ohio","HD 49","D"],
  "larry_he_ny": ["Larry He","New York State Senator","New York","SD 17","D"],
  "lbertrice_solomon_nc": ["L'Bertrice Solomon","North Carolina State Representative","North Carolina","HD 26","D"],
  "leah_m_halton_pope_ny": ["Leah M. Halton-Pope","New York State Assembly Member","New York","District 141","D"],
  "leanne_gandy_nm": ["Leanne Gandy","New Mexico State Representative","New Mexico","District 66","R"],
  "levon_barnes_nc": ["LeVon Barnes","North Carolina State Representative","North Carolina","HD 64","D"],
  "lisa_kaul_ny": ["Lisa Kaul","New York State Senator","New York","SD 39","D"],
  "lisa_malkie_vider_ny": ["Lisa Malkie Vider","New York State Senator","New York","SD 9","D"],
  "lynne_russo_nc": ["Lynne Russo","North Carolina State Representative","North Carolina","HD 117","D"],
  "mandy_newton_rosenow_ia": ["Mandy Newton Rosenow","Iowa State Representative","Iowa","HD 46","D"],
  "marcus_molinaro_ny": ["Marcus Molinaro","New York State Assembly Member","New York","District 102","R"],
  "mark_benjamin_ny": ["Mark Benjamin","New York State Assembly Member","New York","District 131","R"],
  "mark_burrows_nc": ["Mark Burrows","North Carolina State Representative","North Carolina","HD 119","D"],
  "mark_d_carver_nc": ["Mark D. Carver","North Carolina State Representative","North Carolina","HD 109","D"],
  "mark_johnson_oh": ["Mark Johnson","Ohio State Representative","Ohio","HD 92","R"],
  "mark_speed_nc": ["Mark Speed","North Carolina State Representative","North Carolina","HD 7","D"],
  "matt_lundy_oh": ["Matt Lundy","Ohio State Representative","Ohio","HD 53","D"],
  "matt_reisetter_ia": ["Matt Reisetter","Iowa State Representative","Iowa","HD 76","R"],
  "matt_robinson_ia": ["Matt Robinson","Iowa State Representative","Iowa","HD 72","D"],
  "matthew_oleson_ia": ["Matthew Oleson","Iowa State Representative","Iowa","HD 38","R"],
  "maurice_mo_brown_ny": ["Maurice Mo Brown","New York State Assembly Member","New York","District 129","D"],
  "meghann_foster_ia": ["Meghann Foster","Iowa State Senator","Iowa","SD 43","D"],
  "michael_c_gentile_ny": ["Michael C. Gentile","New York State Assembly Member","New York","District 119","R"],
  "mike_baker_oh": ["Mike Baker","Ohio State Representative","Ohio","HD 52","D"],
  "mike_fisher_ky": ["Mike Fisher","Kentucky State Representative","Kentucky","HD 70","R"],
  "mike_jones_ia": ["Mike Jones","Iowa State Representative","Iowa","HD 32","D"],
  "mike_roberto_oh": ["Mike Roberto","Ohio State Senator","Ohio","SD 27","D"],
  "mike_tupper_ia": ["Mike Tupper","Iowa State Representative","Iowa","HD 52","D"],
  "mitra_subedi_ky": ["Mitra Subedi","Kentucky State Representative","Kentucky","HD 30","D"],
  "molly_buck_ia": ["Molly Buck","Iowa State Representative","Iowa","HD 41","D"],
  "nate_boulton_ia": ["Nate Boulton","Iowa State Representative","Iowa","HD 39","D"],
  "nathaniel_hezekiah_ny": ["Nathaniel Hezekiah III","New York State Assembly Member","New York","District 32","D"],
  "nick_salazar_ia": ["Nick Salazar","Iowa State Representative","Iowa","HD 96","D"],
  "nicole_sigurdson_oh": ["Nicole Sigurdson","Ohio State Representative","Ohio","HD 19","D"],
  "nikhil_wagle_ia": ["Nikhil Wagle","Iowa State Senator","Iowa","SD 47","D"],
  "paolo_a_pironi_ny": ["Paolo A. Pironi","New York State Assembly Member","New York","District 15","R"],
  "patricia_smith_nc": ["Patricia Smith","North Carolina State Representative","North Carolina","HD 23","D"],
  "patrick_martinez_ny": ["Patrick Martinez","New York State Assembly Member","New York","District 30","D"],
  "patti_rockey_oh": ["Patti Rockey","Ohio State Representative","Ohio","HD 81","R"],
  "pesach_osina_ny": ["Pesach Osina","New York State Assembly Member","New York","District 23","D"],
  "randy_meier_ia": ["Randy Meier","Iowa State Representative","Iowa","HD 69","D"],
  "raul_s_turrieta_nm": ["Raul S Turrieta","New Mexico State Representative","New Mexico","District 39","D"],
  "richard_j_rettig_oh": ["Richard J. Rettig","Ohio State Representative","Ohio","HD 75","D"],
  "rickie_allen_gonzales_nm": ["Rickie Allen Gonzales II","New Mexico State Representative","New Mexico","District 7","D"],
  "robert_driesen_ia": ["Robert Driesen","Iowa State Representative","Iowa","HD 3","R"],
  "robert_levertis_bell_ky": ["Robert LeVertis Bell","Kentucky State Representative","Kentucky","HD 43","D"],
  "rodney_sadler_nc": ["Rodney Sadler","North Carolina State Representative","North Carolina","HD 106","D"],
  "ryan_j_taughrin_ny": ["Ryan J. Taughrin","New York State Assembly Member","New York","District 143","D"],
  "ryan_rivers_oh": ["Ryan Rivers","Ohio State Senator","Ohio","SD 19","R"],
  "ryan_stanford_ky": ["Ryan Stanford","Kentucky State Representative","Kentucky","HD 39","D"],
  "sam_davis_nc": ["Sam Davis III","North Carolina State Representative","North Carolina","HD 5","D"],
  "sam_page_nc": ["Sam Page","North Carolina State Senator","North Carolina","SD 26","R"],
  "sam_wooden_ia": ["Sam Wooden","Iowa State Representative","Iowa","HD 71","D"],
  "samantha_kattan_ny": ["Samantha Kattan","New York State Assembly Member","New York","District 37","D"],
  "samantha_salamon_oh": ["Samantha Salamon","Ohio State Representative","Ohio","HD 35","D"],
  "samy_el_baroudi_ia": ["Samy El-Baroudi","Iowa State Senator","Iowa","SD 17","D"],
  "sarah_boses_nm": ["Sarah Boses","New Mexico State Representative","New Mexico","District 50","D"],
  "sarah_cole_mcintosh_ky": ["Sarah Cole McINTOSH","Kentucky State Senator","Kentucky","SD 36","D"],
  "scott_dimauro_oh": ["Scott DiMauro","Ohio State Representative","Ohio","HD 16","D"],
  "seth_h_martin_nm": ["Seth H Martin","New Mexico State Representative","New Mexico","District 63","R"],
  "seth_woodall_nc": ["Seth Woodall","North Carolina State Representative","North Carolina","HD 65","R"],
  "shannon_r_fredericks_ny": ["Shannon R. Fredericks","New York State Assembly Member","New York","District 14","R"],
  "shawn_olorundami_ia": ["Shawn Olorundami","Iowa State Representative","Iowa","HD 1","D"],
  "shawn_stevens_oh": ["Shawn Stevens","Ohio State Representative","Ohio","HD 61","R"],
  "stacie_a_baker_oh": ["Stacie A. Baker","Ohio State Senator","Ohio","SD 3","D"],
  "stephen_ryan_dodson_nm": ["Stephen Ryan Dodson","New Mexico State Representative","New Mexico","District 59","R"],
  "steve_baier_ia": ["Steve Baier","Iowa State Senator","Iowa","SD 9","R"],
  "suhas_kulkarni_ky": ["Suhas Kulkarni","Kentucky State Representative","Kentucky","HD 48","D"],
  "tammie_nabywaniec_ny": ["Tammie Nabywaniec","New York State Assembly Member","New York","District 117","R"],
  "tanner_hesterberg_ky": ["Tanner Hesterberg","Kentucky State Representative","Kentucky","HD 95","R"],
  "thomas_j_monks_nc": ["Thomas J. Monks","North Carolina State Representative","North Carolina","HD 73","D"],
  "tim_hall_ky": ["Tim Hall","Kentucky State Representative","Kentucky","HD 31","D"],
  "tim_merrick_nc": ["Tim Merrick","North Carolina State Representative","North Carolina","HD 20","D"],
  "tom_herner_oh": ["Tom Herner","Ohio State Representative","Ohio","HD 37","D"],
  "tom_walton_ia": ["Tom Walton","Iowa State Representative","Iowa","HD 28","D"],
  "ukeme_awakessien_jeter_oh": ["Ukeme Awakessien Jeter","Ohio State Representative","Ohio","HD 7","D"],
  "vanessa_aronson_ny": ["Vanessa Aronson","New York State Assembly Member","New York","District 73","D"],
  "veleria_m_levy_nc": ["Veleria M. Levy","North Carolina State Representative","North Carolina","HD 99","D"],
  "vincent_collis_ia": ["Vincent Collis","Iowa State Representative","Iowa","HD 61","D"],
  "wellie_jackson_nc": ["Wellie Jackson","North Carolina State Representative","North Carolina","HD 22","R"],
  "wes_enos_ia": ["Wes Enos","Iowa State Senator","Iowa","SD 23","R"],
  "wes_pate_ky": ["Wes Pate","Kentucky State Representative","Kentucky","HD 14","R"],
  "zac_haines_oh": ["Zac Haines","Ohio State Senator","Ohio","SD 7","R"],
};
// [name, office, state, district]
const CHANGED_ROWS_2027 = {
  "abrams_oh": ["Cindy Abrams","Former Ohio State Representative","Ohio","HD 29"],
  "amillner": ["Ann Millner","Former Utah State Senator","UT District 5",null],
  "andrea_white_oh": ["Andrea White","Former Ohio State Representative","Ohio","HD 36"],
  "angela_choberka": ["Angela Choberka","Utah State Representative","UT District 9",null],
  "anthony_loubet": ["Anthony E. Loubet","Former Utah State Representative","UT District 27 (Salt Lake County)",null],
  "ashby_ny": ["Jacob Ashby","Former New York State Senator","New York","SD 43"],
  "auxier_h4": ["Tiara Auxier","Former Utah State Representative","UT District 4 (Morgan / Summit / Rich County)",null],
  "blake_townsend": ["Blake Townsend","Utah State Representative","UT District 36",null],
  "blouin_s13": ["Nate Blouin","Former Utah State Senator","UT District 13 (Millcreek / Salt Lake City)",null],
  "bolinder_h68": ["Bridger Bolinder","Former Utah State Representative","UT District 29 (Tooele / Grantsville)",null],
  "brenner_oh": ["Andrew O. Brenner","Former Ohio State Senator","Ohio","SD 19"],
  "brent_oh": ["Juanita O. Brent","Former Ohio State Representative","Ohio","HD 18"],
  "brooks_benson": ["Brooks Benson","Utah State Senator","UT District 11","SD 11"],
  "callender_oh": ["Jamie Callender","Former Ohio State Representative","Ohio","HD 57"],
  "canzoneri_fitzpatrick_ny": ["Patricia Canzoneri-Fitzpatrick","Former New York State Senator","New York","SD 9"],
  "carol_spackman_moss": ["Carol Spackman Moss","Former Utah State Representative","UT District 34 (Holladay, Salt Lake County)",null],
  "celeste_johnson": ["Celeste T. Johnson","Utah State Representative","UT District 59",null],
  "chan_ny": ["Stephen T. Chan","Former New York State Senator","New York","SD 17"],
  "cheryl_acton": ["Cheryl K. Acton","Former Utah State Representative","UT District 38 (Salt Lake County)",null],
  "christina_cj_hernandez": ["Christina “CJ” Hernandez","Utah State Senator","UT District 5","SD 5"],
  "christine_watkins": ["Christine Watkins","Former Utah State Representative","UT District 67 (Price, Carbon County)",null],
  "clinton_okerlund": ["Clinton Okerlund","Former Utah State Representative","UT District 42 (Sandy, Salt Lake County)",null],
  "david_chappell": ["David Chappell","Utah State Representative","UT District 62",null],
  "demetriou_oh": ["Steve Demetriou","Former Ohio State Representative","Ohio","HD 35"],
  "doug_fiefia": ["Doug Fiefia","Utah State Senator","UT District 18","SD 18"],
  "dovilla_oh": ["Michael D. Dovilla","Former Ohio State Representative","Ohio","HD 17"],
  "drew_howells": ["Drew Howells","Utah State Representative","UT District 39",null],
  "eliason_h45": ["Steve Eliason","Former Utah State Representative","UT District 43 (Sandy, Salt Lake County)",null],
  "emily_buss": ["Emily Buss","Former Utah State Senator","UT District 11 (Eagle Mountain / Tooele, Utah County)",null],
  "erik_r_craythorne": ["Erik R. Craythorne","Utah State Representative","UT District 13",null],
  "ghanbari_oh": ["Haraz N. Ghanbari","Former Ohio State Representative","Ohio","HD 75"],
  "hearcel_craig_oh": ["Hearcel F. Craig","Former Ohio State Senator","Ohio","SD 15"],
  "hollins_h24": ["Sandra Hollins","Former Utah State Representative","UT District 21 (Salt Lake City)",null],
  "hoops_oh": ["James M. Hoops","Former Ohio State Representative","Ohio","HD 81"],
  "humphrey_oh": ["Latyna M. Humphrey","Ohio State Senator","Ohio","SD 15"],
  "iva_williams": ["Iva Williams","Utah State Representative","UT District 42",null],
  "ivory_h39": ["Ken Ivory","Former Utah State Representative","UT District 39 (West Jordan)",null],
  "jake_hunsaker": ["Jake Hunsaker","Utah State Representative","UT District 48",null],
  "jake_sawyer": ["Jake Sawyer","Former Utah State Representative","UT District 9 (Ogden / Weber Co.)",null],
  "james_dunnigan": ["James Dunnigan","Former Utah State Representative","UT District 36 (Taylorsville, Salt Lake County)",null],
  "jason_b_kyle": ["Jason B. Kyle","Former Utah State Representative","UT District 8 (Morgan / Weber County)",null],
  "jason_thompson": ["Jason E. Thompson","Former Utah State Representative","UT District 3 (Cache County)",null],
  "jess_birtcher": ["Jess Birtcher","Utah State Representative","UT District 44",null],
  "jessica_ramos_ny": ["Jessica Ramos","Former New York State Senator","New York","SD 13"],
  "jim_thomas_oh": ["Jim Thomas","Former Ohio State Representative","Ohio","HD 49"],
  "john_taylor": ["John Taylor","Utah State Representative","UT District 14",null],
  "joseph_miller_oh": ["Joseph A. Miller, III","Former Ohio State Representative","Ohio","HD 53"],
  "jr_bird": ["JR Bird","Utah State Representative","UT District 67",null],
  "jstevenson": ["Jerry Stevenson","Former Utah State Senator","UT District 6",null],
  "julie_jackson": ["Julie Jackson","Utah State Representative","UT District 34",null],
  "karen_m_peterson": ["Karen M. Peterson","Former Utah State Representative","UT District 13 (Davis County)",null],
  "kavanagh_ny": ["Brian Kavanagh","Former New York State Senator","New York","SD 27"],
  "kcullimore": ["Kirk Cullimore","Former UT State Senator","UT District 19 (Sandy / Draper / Cottonwood Heights)",null],
  "kim_james": ["Kim James","Utah State Representative","UT District 8",null],
  "koford_h10": ["Jill Koford","Former Utah State Representative","UT District 10 (South Ogden, Weber County)",null],
  "kohler_h59": ["Mike Kohler","Former Utah State Representative","UT District 59 (Heber City, Wasatch / Summit County)",null],
  "lear_oh": ["Beth Lear","Former Ohio State Representative","Ohio","HD 61"],
  "lili_bitner": ["Lili Bitner","Utah State Representative","UT District 17",null],
  "lisonbee_h14": ["Karianne Lisonbee","Former Utah State Representative","UT District 14 (Clearfield / Syracuse)",null],
  "liz_oates": ["Liz Oates","Utah State Representative","UT District 27",null],
  "lorenz_oh": ["Brian Lorenz","Former Ohio State Representative","Ohio","HD 60"],
  "manning_oh": ["Gayle Manning","Ohio State Senator","Ohio","SD 13"],
  "martins_ny": ["Jack M. Martins","Former New York State Senator","New York","SD 7"],
  "matt_macpherson": ["Matt MacPherson","Former Utah State Representative","UT District 26 (Salt Lake County)",null],
  "mballard": ["Melissa G. Ballard","Former Utah State Representative","UT District 20 (Davis County)",null],
  "mccay_s11": ["Daniel McCay","Former Utah State Senator","UT District 18 (Riverton / Herriman)",null],
  "mcclain_oh": ["Riordan T. McClain","Former Ohio State Representative","Ohio","HD 87"],
  "mcnally_oh": ["Lauren McNally","Former Ohio State Representative","Ohio","HD 58"],
  "michael_finch": ["Michael E. Finch","Utah State Representative","UT District 26",null],
  "michael_lee_nc": ["Michael Lee","Former North Carolina State Senator","North Carolina","SD 7"],
  "nickie_antonio": ["Nickie Antonio","Former Ohio State Senator","Ohio","SD 23"],
  "nthurston": ["Norman K Thurston","Former Utah State Representative","UT District 62 (Utah County)",null],
  "oelslager_oh": ["Scott Oelslager","Former Ohio State Representative","Ohio","HD 48"],
  "ofa_matagi": ["Ofa Matagi","Utah State Representative","UT District 43",null],
  "palumbo_ny": ["Anthony H. Palumbo","Former New York State Senator","New York","SD 1"],
  "patrick_belmont": ["Patrick Belmont","Utah State Representative","UT District 3",null],
  "phil_berger": ["Phil Berger","Former State Senate President pro Tempore","North Carolina","SD 26"],
  "phil_graves": ["Phil Graves","Utah State Representative","UT District 20",null],
  "plummer_oh": ["Phil Plummer","Ohio State Senator","Ohio","SD 5"],
  "reynolds_oh": ["Michele Reynolds","Former Ohio State Senator","Ohio","SD 3"],
  "richardson_oh": ["Tracy M. Richardson","Former Ohio State Representative","Ohio","HD 86"],
  "rob_mccolley": ["Rob McColley","Former State Senate President","Ohio","SD 1"],
  "robinson_oh": ["Phillip M. Robinson, Jr.","Former Ohio State Representative","Ohio","HD 19"],
  "roegner_oh": ["Kristina D. Roegner","Former Ohio State Senator","Ohio","SD 27"],
  "roemer_oh": ["Bill Roemer","Former Ohio State Representative","Ohio","HD 31"],
  "rolison_ny": ["Rob Rolison","Former New York State Senator","New York","SD 39"],
  "rosemary_lesser": ["Rosemary T. Lesser","Utah State Representative","UT District 10",null],
  "russo_oh": ["C. Allison Russo","Former Ohio State Representative","Ohio","HD 7"],
  "sadams": ["Stuart Adams","Former Utah Senate President","UT District 7 (Layton, Davis County)",null],
  "sayegh_ny": ["Nader J. Sayegh","Former New York State Assembly Member","New York","District 90"],
  "sergio_sotelo": ["Sergio Sotelo","Utah State Representative","UT District 38",null],
  "shana_anderson": ["Shana Anderson","Utah State Senator","UT District 19","SD 19"],
  "sheldon_birch": ["Sheldon Birch","Utah State Representative","UT District 29",null],
  "silvia_catten": ["Silvia Catten","Utah State Senator","UT District 13","SD 13"],
  "stephanie_hollist": ["Stephanie Hollist","Utah State Senator","UT District 7","SD 7"],
  "stephen_huffman_oh": ["Stephen A. Huffman","Former Ohio State Senator","Ohio","SD 5"],
  "stephen_otterstrom": ["Stephen Otterstrom","Utah State Representative","UT District 21",null],
  "stewart_e_barlow": ["Stewart E. Barlow","Former Utah State Representative","UT District 17 (Davis County)",null],
  "sweeney_oh": ["Bride Rose Sweeney","Ohio State Senator","Ohio","SD 23"],
  "tamara_tran_kaysville": ["Tamara Tran","Utah State Senator","UT District 6","SD 6"],
  "tedisco_ny": ["Mr. James Tedisco","Former New York State Senator","New York","SD 44"],
  "teuscher_h44": ["Jordan Teuscher","Former Utah State Representative","UT District 44 (South Jordan)",null],
  "tlee": ["Trevor Lee","Former UT State Representative","UT District 16",null],
  "upchurch_oh": ["Terrence Upchurch","Former Ohio State Representative","Ohio","HD 20"],
  "weber_ny": ["Bill Weber","Former New York State Senator","New York","SD 38"],
  "weik_ny": ["Alexis Weik","Former New York State Senator","New York","SD 8"],
  "williams_oh": ["Josh Williams","Former Ohio State Representative","Ohio","HD 44"],
  "wilson_oh": ["Steve Wilson","Former Ohio State Senator","Ohio","SD 7"],
  "young_oh": ["Tom Young","Former Ohio State Representative","Ohio","HD 37"],
  "zane_woolstenhulme": ["Zane Woolstenhulme","Utah State Representative","UT District 4",null],
  "zellner_ny": ["Jeremy J. Zellner","Former New York State Senator","New York","SD 61"],
};
// [previous holder, January 2027 holder]
const BOARDS_2027 = {
  "district-mi-hd-109.html": ["bohnak_mi","anna_rink"],
  "district-mi-hd-27.html": ["linting_mi","jaime_churches"],
  "district-mi-hd-28.html": ["thompson_mi","sherry_berecz"],
  "district-mi-hd-44.html": ["frisbie_mi","jim_haadsma"],
  "district-mi-hd-46.html": ["schmaltz_mi","jan_maino"],
  "district-mi-hd-55.html": ["tisdel_mi","alex_hawkins"],
  "district-mi-hd-86.html": ["deboer_mi","joseph_mcclusky"],
  "district-mi-sd-9.html": ["webber_mi","theresa_brooks"],
  "district-nc-hd-105.html": ["cotham_nc","ken_mccool"],
  "district-nc-hd-25.html": ["chesser_nc","lorenza_wilkins"],
  "district-nc-hd-37.html": ["pare_nc","winn_decker"],
  "district-nc-sd-11.html": ["barnes_nc","james_d_gailliard_nc"],
  "district-nc-sd-7.html": ["michael_lee_nc","jessica_bichler"],
  "district-ny-hd-107.html": ["bendett_ny","chloe_pierce"],
  "district-ny-hd-143.html": ["chludzinski_ny","ryan_j_taughrin_ny"],
  "district-ny-hd-46.html": ["brook_krasny_ny","chris_mccreight"],
  "district-ny-sd-38.html": ["weber_ny","joe_rand"],
  "district-ny-sd-39.html": ["rolison_ny","lisa_kaul_ny"],
  "district-ny-sd-43.html": ["ashby_ny","devin_r_lander_ny"],
  "district-ny-sd-44.html": ["tedisco_ny","sarah_rogerson"],
  "district-oh-hd-17.html": ["dovilla_oh","megan_coy"],
  "district-oh-hd-36.html": ["andrea_white_oh","rose_lounsbury"],
  "district-oh-hd-60.html": ["lorenz_oh","shelby_kimball"],
  "district-ut-hd-10.html": ["koford_h10","rosemary_lesser"],
  "district-ut-hd-14.html": ["lisonbee_h14","john_taylor"],
  "district-ut-hd-16.html": ["tlee","bob_j_stevenson_ut"],
  "district-ut-hd-21.html": ["hollins_h24","stephen_otterstrom"],
  "district-ut-hd-29.html": ["bolinder_h68","sheldon_birch"],
  "district-ut-hd-34.html": ["carol_spackman_moss","julie_jackson"],
  "district-ut-hd-36.html": ["james_dunnigan","blake_townsend"],
  "district-ut-hd-39.html": ["ivory_h39","drew_howells"],
  "district-ut-hd-4.html": ["auxier_h4","zane_woolstenhulme"],
  "district-ut-hd-42.html": ["clinton_okerlund","iva_williams"],
  "district-ut-hd-43.html": ["eliason_h45","ofa_matagi"],
  "district-ut-hd-44.html": ["teuscher_h44","jess_birtcher"],
  "district-ut-hd-59.html": ["kohler_h59","celeste_johnson"],
  "district-ut-hd-67.html": ["christine_watkins","jr_bird"],
  "district-ut-hd-9.html": ["jake_sawyer","angela_choberka"],
  "district-ut-sd-11.html": ["emily_buss","brooks_benson"],
  "district-ut-sd-13.html": ["blouin_s13","silvia_catten"],
  "district-ut-sd-18.html": ["mccay_s11","doug_fiefia"],
  "district-ut-sd-19.html": ["kcullimore","shana_anderson"],
  "district-ut-sd-5.html": ["amillner","christina_cj_hernandez"],
  "district-ut-sd-6.html": ["jstevenson","tamara_tran_kaysville"],
  "district-ut-sd-7.html": ["sadams","stephanie_hollist"],
};

export function changeover2027({ RO, ok, eq, failures, must }) {
  const load = (src) => { const w = {}; w.window = w; vm.runInContext(src, vm.createContext(w)); return w; };
let before2027Roster = null;
const previous2027 = () => {
  if (!before2027Roster) {
    const src = AT("d85efd9fd")("cmp-data.js");
    must(src, "no git baseline before the January 2027 changeover");
    before2027Roster = load(src).CMP_DATA;
  }
  return before2027Roster;
};
let before2027Boards = null;
const J2027 = JSON.stringify;
const checkBoard2027 = (f) => {
  if (!before2027Boards) before2027Boards = {};
  const AT2027 = AT("d85efd9fd");
  before2027Boards[f] = AT2027(f);
  must(before2027Boards[f] !== null, "no pre-2027 board " + f);
  const [oldPid, nextPid] = BOARDS_2027[f];
  const old = previous2027()[oldPid], next = RO[nextPid] || {};
  eq(next.termStart, "2027-01-01", f + ": the 2027 board holder's term start");
  eq(next.candidate, false, f + ": the 2027 board holder is seated");
  const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const link = (pid) => '<a href="/p/' + pid + '">';
  const expected = before2027Boards[f].split("\n").map((line) => {
    if (line.includes("scripts/district-board.template.html and one roster row:") && line.endsWith(" → " + oldPid + "."))
      return line.slice(0, -oldPid.length - 1) + nextPid + ".";
    if (line.includes(link(oldPid) + "read the sitting member&rsquo;s record</a>"))
      return line.replace(link(oldPid), link(nextPid));
    if (line.includes("<span data-pdxdb-roster-name>"))
      return line.replace(/(<span data-pdxdb-roster-name>)(.*?)(<\/span>)/, (_m, a, _n, b) => a + esc(next.name) + b);
    if (f === "district-ut-sd-19.html" && line.includes("<span data-pdxdb-roster-office>"))
      return line.replace(/(<span data-pdxdb-roster-office>)(.*?)(<\/span>)/, (_m, a, _n, b) => a + esc(next.office) + b);
    return line;
  }).join("\n");
  ok(old && before2027Boards[f].includes(link(oldPid)), f + ": the previous board holder is on the pre-2027 board");
  ok(R(f) === expected, f + ": only the holder changed in the 2027 board");
};


  const checkChanged2027 = (pid) => {
    const row = RO[pid] || {}, previous = previous2027()[pid];
    eq(J2027([row.name, row.office, row.state, row.district ?? null]), J2027(CHANGED_ROWS_2027[pid]), pid + ": 2027 roster row");
    const allowed = new Set(["office"]);
    if (row.termEnd === "2026-12-31") {
      allowed.add("termEnd");
      eq(row.office, "Former " + previous.office, pid + ": departed member marked Former");
    } else {
      eq(row.termStart, "2027-01-01", pid + ": 2027 term start");
      eq(row.candidate, false, pid + ": seated in 2027");
      for (const k of ["termStart", "district", "state"]) allowed.add(k);
      if (previous.candidate === true || ["tamara_tran_kaysville", "doug_fiefia", "rosemary_lesser"].includes(pid)) {
        for (const k of ["candidate", "candidacyStatus", "nextElection"]) allowed.add(k);
      }
      if (pid === "tamara_tran_kaysville") { allowed.add("party"); eq(row.party, "R", pid + ": party"); }
    }
    const rest = (x) => J2027(Object.keys(x || {}).filter((k) => !allowed.has(k)).sort().map((k) => [k, x[k]]));
    eq(rest(row), rest(previous), pid + ": fields unrelated to the 2027 changeover moved");
  };
  const checkNew2027 = (pid) => {
    const [name, office, state, district, party] = NEW_ROWS_2027[pid];
    const expected = { name, office, state, ...(district === null ? {} : { district }), party, candidate: false, termStart: "2027-01-01", score: null, kept: 0, broken: 0, pending: 0, icon: "🏛", issues: [] };
    eq(previous2027()[pid], undefined, pid + ": was not on the roster before the 2027 changeover");
    eq(J2027(RO[pid]), J2027(expected), pid + ": new 2027 officeholder row");
  };
  return { NEW_ROWS_2027, CHANGED_ROWS_2027, BOARDS_2027, checkBoard2027, checkChanged2027, checkNew2027 };
}
