"""Complete article list: verified contents pages, plus every previous article that is not an ad."""

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path("/workspace")
OLD = json.loads(Path("/tmp/old-catalog.json").read_text())["articles"]

# title, author, printed page. Read from the contents page image or a clean text layer.
TOC = {
    91: [
        ("Editorial", "", 1),
        ("Central Board Report", "", 4),
        ("Sisterhood Report", "", 7),
        ("Shaare Shalom Board Report", "", 9),
        ("Youth Committee Report", "", 11),
        ("Mashadi Cultural & Educational Committee Report", "", 17),
        ("Mazal Tov", "", 21),
        ("Honoring Mehdi Hariri", "", 24),
        ("The Syrian-Mashadi Symposium", "", 26),
        ("The Mashadi Singles Forum", "", 28),
        ("Community News", "", 29),
        ("Dr. Farrokh Dilmanian Receives Award", "", 30),
        ("Money Matters", "", 32),
        ("Yom HaShoah Commemoration", "", 32),
        ("Memory of a Passover Seder", "", 33),
        ("A Moment in Kabul", "", 34),
        ("Health", "", 36),
        ("National Cyber Alert System", "", 38),
        ("MYC Shabbat Getaway Memories", "", 40),
        ("The Eccentric Corner", "", 41),
        ("The Tombs of Esther & Mordechai", "", 42),
        ("Viewpoints: Lashon Hara for Dummies", "", 43),
        ("Farsi Section", "", 45),
    ],
    92: [
        ("Editorial", "", 1),
        ("Central Board Report", "", 5),
        ("From the Desk of Rabbi Bitton", "", 6),
        ("Shaare Shalom Board Report", "", 7),
        ("Sisterhood Report", "", 8),
        ("YMJC Board Report", "", 10),
        ("Youth Committee Report", "", 11),
        ("Community News", "", 16),
        ("Mazal Tov", "", 17),
        ("Great Neck Vigilant Reaches", "", 20),
        ("For my Dearest Brother Sam", "", 22),
        ("Life of Naor", "", 22),
        ("Letters", "", 23),
        ("UMJCA Boards & Committees", "", 25),
        ("Health", "", 28),
        ("Money Matters", "", 31),
        ("My Israel Experience", "", 32),
        ("Facebook: Newest Obsession", "Jennifer Kohanim", 34),
        ("The Eccentric Corner", "", 36),
        ("Viewpoints: The Wedding Guest", "", 37),
        ("The Guest List", "", 39),
        ("Godsend", "", 40),
        ("Mobarak-Baad", "", 41),
        ("Shir LaMaalot", "", 42),
        ("Farsi Section", "", 45),
    ],
    93: [
        ("Editorial", "", 1),
        ("Central Board Report", "", 4),
        ("Shaare Shalom Board Report", "", 5),
        ("YMJC Board Report", "", 6),
        ("Youth Committee Report", "", 7),
        ("From the Desk of Rabbi Bitton", "", 14),
        ("Mazal Tov", "", 15),
        ("Community News", "", 18),
        ("Global Mashadi Jewish Federation", "", 20),
        ("A Mashadi Pioneer", "", 21),
        ("My Grandmother", "", 22),
        ("Excellence In Technology Journalism", "", 24),
        ("Tradition of Mashadi Women", "", 26),
        ("The Outdoorsy Iranian", "", 26),
        ("Letter to Megillah", "", 27),
        ("Current Event", "", 28),
        ("MYC Shabbat Getaway Memories", "", 30),
        ("The Power of the Internet", "", 31),
        ("Magical Season", "", 32),
        ("Ilz's Fantasy Football", "", 33),
        ("The Eccentric Corner", "", 34),
        ("Viewpoints: Material Girls and Guys", "", 35),
        ("Tales from the 8:19 Express", "", 36),
        ("The Audacity of Money", "", 38),
        ("Evolution or Devolution?", "", 39),
        ("Farsi Section", "", 43),
    ],
    94: [
        ("Editorial", "", 1),
        ("Dad's Eulogy", "", 4),
        ("A Moral Compass", "", 5),
        ("Central Board Report", "", 6),
        ("Letter from MYC President", "", 7),
        ("Youth Committee Report", "", 8),
        ("Community News", "", 10),
        ("Yom Ha'atzmaut", "", 10),
        ("Mazal Tov", "", 16),
        ("Graduation Ceremony 2009", "", 18),
        ("Money Matters", "", 23),
        ("Jihad Goes Global", "", 24),
        ("The Eccentric Corner", "", 26),
        ("Viewpoints", "", 27),
        ("The Costco Conundrum", "", 27),
        ("The Eccentric Corner", "", 28),
        ("Queens vs. Great Neck", "", 29),
        ("Football Sunday", "", 30),
        ("Farsi Section", "", 32),
        ("Global Mashadi Jewish Federation (Insert)", "", 32),
    ],
    96: [
        ("Editorial", "", 1),
        ("Central Board Report", "", 4),
        ("Global Mashadi Jewish Federation", "", 5),
        ("Youth Committee Report", "", 7),
        ("YMJC Board Report", "", 10),
        ("Mashadi Cultural & Educational Committee Report", "", 12),
        ("Mazal Tov", "", 17),
        ("Community News", "", 21),
        ("Commencement Address at KSU", "", 24),
        ("Success in Today's Global Economy", "", 26),
        ("Holocaust Remembrance Day 2010", "", 28),
        ("Mashadi Magic 2010", "", 30),
        ("Big Changes in Estate Planning in 2010", "", 32),
        ("Soup Kitchen in Israel", "", 33),
        ("Roots, What Roots?", "", 34),
        ("Tomchei Shabbos of Queens", "", 38),
        ("Getting to Know Michelle Hackman", "", 41),
        ("Questions for Mike Dilamani", "", 44),
        ("What To Eat? Where to Eat?", "", 46),
        ("Faux Flattery", "", 49),
        ("Behind the Mother", "", 51),
        ("My Uncle Has Changed My World", "", 52),
    ],
    97: [
        ("Editorial", "", 1),
        ("Central Board Report", "", 4),
        ("Global Mashadi Jewish Federation", "", 7),
        ("Shaare Shalom Synagogue Report", "", 10),
        ("Community News", "", 12),
        ("Mazal Tov", "", 15),
        ("It's Your Turn", "", 18),
        ("UMJCA Election 2010 Results", "", 22),
        ("Community Bat and Bar Mitzvah", "", 25),
        ("President Bill Clinton at the Sharf Residence", "", 28),
        ("A Home Away from Home", "", 30),
        ("Israel Trip 2010", "", 31),
        ("IVREAD, The Hebrew Reading", "", 34),
        ("Soup Kitchen in Israel", "", 33),
        ("Who Said Amputees Can't Fly?!", "", 36),
        ("Kami Kalaty & Marathon", "", 37),
        ("On Memory", "", 38),
        ("The Real Central Board", "", 39),
        ("One Flick will Change Shabbat", "", 40),
        ("A Plea for My Land", "", 42),
        ("Money Matters", "", 44),
        ("The Year in Cinema", "", 45),
        ("What To Eat? Where to Eat?", "", 48),
        ("The Eccentric Corner", "", 50),
        ("ViewPoints", "", 51),
    ],
    99: [
        ("Editorial", "", 1),
        ("From the Desk of Rabbi", "", 4),
        ("Central Board Report", "", 6),
        ("Shaare Shalom Synagogue Report", "", 8),
        ("YMJC Report", "", 10),
        ("Sisterhood Election", "", 12),
        ("Community Trip to Poland", "", 14),
        ("Mazal Tov", "", 15),
        ("Community News", "", 19),
        ("Community Bar/Bat Mitzvah", "", 24),
        ("Senior Citizen Club", "", 26),
        ("Graduation Ceremony 2011", "", 27),
        ("My Jewish Hero: Mora Osnat", "", 30),
        ("Do We Have a Problem?", "Jennifer Kohanim", 32),
        ("Israel Corner", "", 34),
        ("Our Children Letters to Gilad Shalit", "", 35),
        ("The Eccentric Corner", "", 36),
        ("Israeli Nobel Prize Winner", "", 38),
        ("A Letter from a Physician", "", 39),
        ("An Inappropriately Silly Satire", "", 43),
        ("Money Matters", "", 44),
        ("ViewPoints", "", 45),
        ("Farsi Section", "", 48),
    ],
    100: [
        ("The Return of Megillah", "", 3),
        ("A Message from the Youth Committee", "", 3),
        ("Overcoming the Snakes", "", 4),
        ("College Education & Mashadi Women", "", 4),
        ("The Challenges that Loom", "", 5),
        ("Everyone Telling Me to \"Follow My Passion\"", "", 7),
        ("To Rent or to Buy?", "", 8),
        ("Inflation: Does it Really Matter?", "", 9),
        ("One Day or Two Days?", "", 10),
        ("Dating Advice", "", 11),
        ("A Tribute to Mrs. Behnaz Dilmanian", "", 12),
        ("Kosher Munchie's Top Restaurants", "", 12),
        ("Changing Laws in Changing Times", "", 13),
        ("Parasha Humor", "", 14),
        ("Megillah Time Machine", "", 17),
        ("Engagements", "", 19),
        ("Photos", "", 21),
        ("Central Board Report", "", 27),
        ("Shaare Shalom Board Report", "", 29),
        ("Ohr Esther Board Report", "", 30),
        ("Shaare Rachamim Board Report", "", 31),
        ("UMJCA Sisterhood Report", "", 32),
        ("UMJCA Program Committee", "", 32),
        ("UMJCA Senior Programming", "", 33),
        ("Mashadi Bikkur Cholim Volunteers", "", 33),
        ("Farsi Section", "", 34),
    ],
    101: [
        ("De-normalizing Underage Drinking", "Rabbi Yosef Bitton", 4),
        ("A Solution for the Synagogue Graduation Predicament", "Herzel Hakimi", 6),
        ("Working Mom or Stay at Home Mom? My Journey with the Question that Dominated My Twenties.", "Jennifer (Kohanim) Pittleman", 7),
        ("Positive Psychology and Torah", "Talia Cohen", 8),
        ("A Short List of Daily Mitzvot for Weekdays & Shabbat", "Rabbi Adam Sabzevari", 9),
        ("Top 3 Parenting Tips... That Can Change Your Life!", "Dina Kalaty", 10),
        ("Shalom Bayit Tip", "Moshe Enayatian", 11),
        ("Baking Recipe: Bread Pudding", "Anat Kamali", 11),
        ("Israel: A Unique, United, & Unimaginable Country", "Jacob Namdar", 12),
        ("An Integrated Approach to Understanding Health", "Valerie Davoodzadeh", 13),
        ("Wedding Attendee Preferences", "Editorial Staff", 14),
        ("Recent Engagements", "", 17),
        ("Recap of the 5782/2022 MYC Israel Discovery Trip", "Deborah Etessami", 18),
        ("Gallery: MYC Israel Discovery trip: 5782/2022", "", 19),
        ("Gallery: Community Bar Mitzvah Ceremony, Jerusalem: 5782/2022", "", 22),
        ("Better Together: A Recap of the 2022 UMJCA Olympic Games", "Joshua C Namdar", 24),
        ("Gallery: Senior Club/Sisterhood Community Picnic", "", 27),
        ("Gallery: Bat Mitzvah Jamaati: August 2022", "", 28),
        ("Message from the UMJCA Supervisory Council", "Cathy Banilevy", 29),
        ("KANISSA BOARD – Suggested Tips for Future Boards, Gabbays, & Congregants", "Michael Hakimian", 30),
        ("So You Think You Speak Farsi?", "Ephraim Aminoff", 31),
        ("GUARDIANSHIP: What Exactly is It – and How to Avoid It?!", "Abraham (Avi) Mazloumi, Esq.", 32),
        ("Iranian Jewry: The End and the Beginning", "Gideon Shirazi", 33),
        ("Yosef & Elul: The Building Blocks of Personal Growth", "Desiree Kashizadeh", 34),
        ("Mashadi Bikkur Cholim", "Dr. Ariel Nassim", 35),
    ],
    103: [
        ("Megillah Mourns the Loss of Mr. Fatollah 'Effy' Hematian z\"l", "Adam Etessami on behalf of the Megillah Editorial Staff", 4),
        ("A Eulogy for my Father", "Benny Hematian", 4),
        ("A Eulogy for my Father", "Bobby Hematian", 7),
        ("Effy Hematian z\"l, An Angel Among Us", "Ryan Liviem", 8),
        ("Interview with One of Our Community's Unique Personalities", "Fatollah Hematian z\"l, Honey Ebrani, Shalom Magazine Editorial Staff", 10),
        ("A Welcome Letter from our General Studies Principal", "Ofier Sigal", 13),
        ("A Welcome Letter from our Judaic Studies Principal", "Rabbi Yosef Bitton", 13),
        ("Grand Opening Ceremony of Magen Ephraim Sephardic Academy", "", 14),
        ("Shabbat and Quality of Life", "Rabbi Yosef Bitton", 16),
        ("Growing Up in Queens", "Michael Mayer", 16),
        ("Putting Back the Shopping Cart and Witnessing Other Random Acts of Kindness", "Sharleen Ijadi", 17),
        ("A Visit to Poland: Context, Purpose, Pride", "Jasmine Dilmanian", 18),
        ("The Benefits of Intermittent Fasting", "Michael Hakimian", 19),
        ("IRS Quietly Changed the Rules on Your Children's Inheritance", "Robert Bichoupan", 20),
        ("Megillah Mourns the Loss of Mr. David Kordvani z\"l", "Adam Etessami on behalf of the Megillah Editorial Staff", 21),
        ("Top 12 Reasons Why I'm Proud to be a Mashadi", "David Kordvani z\"l", 21),
        ("Progress in Motion: Ohr Esther Synagogue's Initial Achievements", "Ohr Esther Synagogue Board, submitted by Jonathan Levian", 22),
        ("Recent Engagements", "", 23),
        ("Year-end Report from the Mashadi Youth Committee", "Submitted by Kayla Hakimian", 24),
        ("Fake Letters to the Fake Editor", "Fake Editor", 25),
        ("MYC Israel Discovery Trip Recap & Highlights", "Charlotte Dilmanian", 27),
        ("Community Bar Mitzvah in Jerusalem", "", 31),
        ("Recap of the 2023 UMJCA Olympic Games", "Submitted by Michael Liuim and Rodney Nassimi", 33),
        ("Mashadi Magic: Season Recap", "Pierce Hakimian", 35),
        ("Mashadi Magic: Coach's Year-End Report", "Michael Liuim", 35),
        ("MYC Summer Trip: Camp Seneca", "", 36),
        ("Mashadi Senior Club Grand Reopening", "", 39),
        ("Keeping Our Children Safe", "Ann Donnely, Patrick Ryder", 39),
    ],
    104: [
        ("Megillah Stands with Israel", "Adam Etessami", 5),
        ("Peace In Our Time", "Adam Etessami", 6),
        ("Men's Solidarity Trip to Israel", "Tony Aziz", 10),
        ("Women's Solidarity Trip to Israel", "Sharleen Ijadi", 14),
        ("Young Men's Solidarity Trip to Israel", "Aaron Aziz", 19),
        ("Women's Solidarity Trip to Israel 2.0", "Debbie Aziz", 25),
        ("March For Israel in Washington D.C.", "Ella Hakimian", 28),
        ("Wartime Report from Baruch College", "", 29),
        ("Wartime Report from Boston University", "Mickey Rahmani, Nathan Rahmani, Joseph Rahmani", 30),
        ("Wartime Report from Cornell University", "Nabi Nabavian", 31),
        ("Wartime Report from the University of Michigan", "Bradley Benilevi", 32),
        ("Wartime Report from New York University", "Sofia Ijadi", 33),
        ("Wartime Report from Syracuse University", "Kayla Kavakeb", 34),
        ("Recent Engagements", "", 35),
        ("Community Honors", "Barham Kamali", 36),
        ("Bat Mitzvah Jamaati", "", 37),
        ("Fake Letters to the Fake Editor", "Fake Editor", 39),
        ("America's young people may be 'educated' but TikTok has made them incredibly ignorant.", "Jonathan Harounoff", 40),
        ("Question and Answer with Rebecca Ijadi Hakimi: Teaching Judaism At Home: What I Learned From Three Incredible Moms", "Rebecca Ijadi Hakimi, Jennifer (Kohanim) Pittleman", 41),
        ("A Message from the Census and Data Committee", "Michael Kamali", 43),
        ("Pesach at MESA", "Rabbi Yosef Bitton", 44),
        ("The Mashadi Takana as Compared to the Syrian Takana", "Besalel Ben Haim", 46),
        ("Should We Help Others", "Yossi Namdar", 47),
        ("Bring Your Bibi/Baba to Bingo!", "", 48),
        ("Senior Club Chanukah Party", "", 50),
        ("The Marriage Crisis", "", 51),
        ("The Three Dating Tendencies Quiz by Logan Ury", "", 53),
        ("Am I Being Too \"Picky\"? Well, It's Not What You Think", "Karen Koren", 54),
        ("Love & Dating: Identifying Your Values for a Healthy Marriage", "Rabbi Adam Sabzevari", 55),
        ("Navigating the Changing Tides: Marriage Challenges in the Mashadi Jewish Community of New York", "Eddie Levian", 56),
        ("\"Elahah Naz\", a love story about assimilation and redemption", "Ebrahim Shaer, translation by Michel Dilamani", 57),
        ("MYC Khesed: Tomchei Shabbat Deliveries", "", 60),
        ("MYC S'winter Trip to Greek Peak", "", 62),
        ("MYC Purim Party", "", 65),
        ("Did you know? New Law Requires Reporting of Corporate Ownership", "Robert Bichoupan", 68),
        ("How To Make The Perfect Steak", "Aaron Aziz", 69),
    ],
    105: [
        ("Names of Hostages", "", 5),
        ("Honor our Fallen Soldiers Project", "", 6),
        ("Britain's Surrender to Islamist Rape Gangs", "Adam Etessami", 7),
        ("Being Welcomed by the Mashadi Community", "Andrew Mittelmann", 8),
        ("Mashadi Youth Committee (MYC) Elections", "Supervisory Council", 9),
        ("The Outgoing 2022 - 2024 Mashadi Youth Committee: Term in Review", "Maggie Banilevi", 10),
        ("Behind the scenes of the October 7th Memorial", "Jessica Cohen and Jessica Hakimian", 12),
        ("MYC October 7 Exhibition & Memorial Program Photos", "", 13),
        ("Mashadi Youth Volunteer Trip to Israel", "Michael Sabzevari", 15),
        ("\"AM ISRAEL CHAI\": What does it mean?", "Farshad Kalaty", 18),
        ("How Has Your Own Jewish Identity and Relationship with Israel Changed Since October 7th?", "Gilad Elian", 19),
        ("Mashadi.IO", "", 20),
        ("Recent Engagements", "", 23),
        ("Fake Letters to the Fake Editor", "Fake Editor", 25),
        ("Pari's Corner", "Pari Hakimian", 25),
        ("A New Way to Transfer Real Estate Upon Passing: Transfer on Death Deeds - An Imperfect Tool", "Robert Bichoupan, Esq.", 27),
        ("Balancing Physical, Emotional, Social, Spiritual, and Cognitive Needs Enables Positive Mental Health", "Debra Ilberman", 27),
        ("The Vital Role of Exercise in Healthy Aging", "Gabriella Nassimiha", 28),
        ("MYC Israel Discovery Trip: 2024 - 5784 Trip Recap & Highlights", "Shirel Kashimallak", 29),
        ("MYC Israel Discovery Trip: 2024 - 5784 Post Trip Interviews", "Zachary Zar, Jaden Livian & Ava Hakimian", 30),
        ("Bat Mitzvah Jamaati", "", 35),
        ("Community Bar Mitzvah Trip Recap", "Elona Aminoff", 36),
        ("Community Bar Mitzvah in Jerusalem", "", 37),
        ("2024 UMJCA Olympic Gold Medalists", "", 40),
        ("MYC Summer Soirée", "", 41),
        ("US General Election", "", 43),
        ("Engagement Statistics", "Adam Etessami", 44),
        ("The Secret to Finding Your Soulmate", "Rabbi Yosef Bitton", 46),
        ("Mashadi Senior Club Annual Picnic", "", 47),
        ("MYC Bring Your Bibi/Baba to Bingo", "", 48),
    ],
    106: [
        ("How Do You Measure Victory in the Middle East?", "Rabbi Yosef Bitton", 6),
        ("Birthright in a War Zone", "Brandon Basal", 8),
        ("Juggling Work, Motherhood, & Building Something I Love", "Dalia Loloi", 10),
        ("From Darkness to Light: Or Levy's Journey Home and Our Meaningful Weekend Together", "Arezou Carmili", 12),
        ("A Year of Growth", "Michal Kalaty", 14),
        ("Keeping Our Persian Flavors Alive, One Reel at a Time", "Daniella Namdar", 15),
        ("The Power of Strength: Fitness for Body, Mind & Future", "Candie Zar", 16),
        ("A Tribute to my Mother: Pary Levian z\"l", "Liza Etessami", 17),
        ("A Tribute to my Older Brother: Larry Levian z\"l", "Eddie Levian", 18),
        ("A Tribute to my Father", "Moossa Levian", 19),
        ("Recent Engagements", "", 20),
        ("A Letter from MYC Vice President, Matin Hakimian", "Matin Hakimian", 23),
        ("Fake Letters to the Fake Editor", "Fake Editor", 24),
        ("Pari's Corner", "Pari Hakimian", 27),
        ("Megillah condemns the assassination of Charlie Kirk", "Editorial Staff", 28),
        ("A Heartbreaker in the Final: Mashadi Magic Fall Short in Double OT Classic", "Alec Namdar", 29),
        ("End of Term Report from the UMJCA Central Board", "Emil Hakimi and Michael Hakimian", 30),
        ("Report from the Mashadi Youth Committee (MYC)", "Yael Bassali & Kayla Kashinejad", 32),
        ("MYC Winter Trip Photos", "", 33),
        ("MYC Purim Party Photos", "", 34),
        ("Kosherist Food & Wine Festival Photos", "", 37),
        ("MYC & Friendship Circle Purim Carnival Photos", "", 39),
        ("Recap of the 2025 Israel Discovery Trip", "Naomi Bassali", 40),
        ("MYC Israel Discovery Trip Photos", "", 42),
        ("2025 Bar Mitzvah Boys", "", 46),
        ("A Simple Formula for Getting Rich", "Rabbi Yosef Bitton", 47),
        ("What are the Benefits of the New York State Standardized Assessments in Yeshivas & Jewish Day Schools?", "Nabila Levian", 48),
        ("From Grape to Greatness: Lessons in Wine and Life", "Philippe Dallacorte", 49),
        ("Updated Engagement Statistics", "", 52),
        ("What Helps Mashadi Singles get Married?", "Adam Etessami & Rabbi Adam Sabzevari", 53),
        ("How Long will Great Neck Housing be Viable for Mashadis?", "Michael Hakimian (Jabarzadeh)", 57),
    ],
    107: [
        ("Megillah Recognizes and Applauds Branches of Bracha", "Editorial Staff", 2),
        ("How Branches of Bracha was Born", "Editorial Staff", 3),
        ("Congratulations to our Winners!", "Branches of Bracha", 4),
        ("The Causes We Support", "Branches of Bracha", 6),
        ("The Housing Crisis: How to Help the Next Generation?", "Editorial Staff", 12),
        ("World News Update: The War on Iran", "Itai Hakimian", 15),
        ("The Party Problem: How to Remake Mashadi Weddings?", "Adam Etessami & Michael Hakimian", 16),
        ("Embrace the Chance to Belong to Something Greater Than Yourself", "Michael M. Mardkha", 18),
        ("The Surprise of the Digital Era: How Media is Disrupting Assimilation", "Hanna Mordekhai", 20),
        ("Community Values Survey & Analysis", "Rabbi Adam Sabzevari & Adam Etessami", 22),
        ("Recent Engagements", "", 34),
        ("Updated Engagement Statistics", "", 37),
        ("Bat Mitzvah Jamaati", "", 38),
        ("Trivia Time", "", 39),
        ("Fake Letters to the Fake Editor", "Fake Editor", 40),
        ("Pari's Corner", "Pari Hakimian", 42),
        ("The Evolution of Kanissa Food", "Ilan Bassali", 43),
        ("Asseret Ha'Diberot & Core Mashadi Values", "Rabbi Michael Livi", 44),
        ("Guidance and Hope for Our Singles and the Brokenhearted", "Sammy Hajibai", 46),
        ("My Israel Decision", "Zachary Zar", 47),
        ("The 35th Anniversary of the First Mashadi Magic Championship", "Rama Bassalali", 48),
        ("Senior Club Picnic", "", 49),
        ("MYC Winter Trip", "", 50),
        ("MYC Purim Party", "", 52),
        ("SBM Kosher FoodFest", "", 56),
        ("Male Infertility: What Every Couple Should Know", "Dr. Justin Loloi", 58),
        ("Community Concern: Why is Wedding Music so Loud?", "Ephraim Aminoff", 59),
        ("The Story Behind \"Treasures of the Mashadi Kitchen\"", "Ania Nassimi", 60),
        ("2025 UMJCA Elections Results", "Supervisory Council", 62),
        ("Report from the Mashadi Youth Committee", "Aiden Dilmanian & Yael Bassali", 63),
        ("Report from the Shaare Shalom Synagogue Board", "Submitted by Adam Livi", 64),
        ("Report from the Shaare Rachamim Synagogue Board", "Co-authored by the SR Synagogue Board", 66),
    ],
}


def fold(value: str) -> str:
    text = unicodedata.normalize("NFKD", value)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", text).strip().lower()


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", fold(value)).strip("-")[:48]
    return slug or "article"


def is_junk(title: str) -> bool:
    text = re.sub(r"\s+", " ", title).strip()
    if not text:
        return True
    if re.search(r"table of contents|^megillah staff$|^our sponsors$|thank you to our supporters|^advertisements?$|^disclaimer$|^masthead$|^sponsored anonymously$|^private capital$", text, re.I):
        return True
    if re.fullmatch(r"contributions\.?", text, re.I):
        return True
    if re.search(r"private office|^dj\b|wholesale|call now|www\.|editor-in-chief", text, re.I):
        return True
    return False


def readable_title(title: str) -> bool:
    letters = re.sub(r"[^A-Za-z]", "", title)
    if len(letters) < 8:
        return False
    vowels = len(re.findall(r"[aeiou]", letters, re.I))
    return vowels / len(letters) >= 0.3


def classify(title: str, old_section: str = "") -> str:
    if re.search(r"fake editor|trivia|satire|parody|eccentric corner|faux flattery|silly|\bhumor\b", title, re.I):
        return "humor"
    if re.search(r"\bphotos?\b|pictorial|photo spread|\bgallery\b", title, re.I):
        return "photos"
    if re.search(r"party|picnic|foodfest|soir[eé]e|jamaati", title, re.I) and not readable_title(title):
        return "photos"
    personal = re.search(r"\bmy israel\b", title, re.I)
    trip = re.search(r"\bisrael\b", title, re.I) and re.search(r"\btrip\b", title, re.I)
    if not personal and (trip or re.search(r"hostage|gaza|\bidf\b|aliyah|fallen soldiers|am israel chai|war on|yom ha.?atzmaut", title, re.I) or (re.search(r"israel", title, re.I) and not re.search(r"decision|experience", title, re.I))):
        return "israel-news"
    if re.search(r"report|community news|mazal tov|engagements?|elections?|statistics|winners|recap|announcement|committee|board|sisterhood|picnic|bingo|soir[eé]e|jamaati|graduation|honors|ceremony|senior club|bar mitzvah|bat mitzvah", title, re.I) or re.search(r"message from the|letter from (?:the |myc|umjca)", title, re.I):
        return "community-updates"
    if not readable_title(title) and old_section in {"community-news", "engagements-simchas", "organization-reports"}:
        return "community-updates"
    if not readable_title(title) and old_section == "photo-spreads":
        return "photos"
    return "feature-editorials"


TOC_PAGE = {91: 3, 92: 3, 93: 3, 94: 5, 96: 3, 97: 3, 99: 3, 100: 3, 101: 3, 103: 3, 104: 4, 105: 4, 106: 5, 107: 10}


def locate(title: str, pages: list, printed: int, toc_page: int) -> int:
    needle = re.sub(r"[^a-z0-9 ]", "", fold(title))[:28].strip()
    hits = []
    if len(needle) >= 12:
        for page in pages:
            if page["page"] == toc_page:
                continue
            hay = re.sub(r"[^a-z0-9 ]", "", fold(page.get("text") or "")[:1600])
            if needle[:16] in hay:
                hits.append(page["page"])
    if hits:
        best = min(hits, key=lambda page_no: (abs(page_no - printed), page_no))
        if abs(best - printed) <= 2:
            return best
    if any(page["page"] == printed for page in pages):
        return printed
    return printed


def row(issue, title, author, page, date, article_id, confidence, summary="", old_section=""):
    author = "" if author in {"-", "—"} else author
    return {
        "article_id": article_id,
        "issue": issue,
        "date": date,
        "page_start": page,
        "page_end": page,
        "title": title,
        "authors": author,
        "contributor_slugs": "",
        "topics": "",
        "section": classify(title, old_section),
        "summary": summary or "",
        "confidence": confidence,
    }


def main():
    by_issue = {}
    for article in OLD:
        by_issue.setdefault(article["issue"], []).append(article)
    articles = []
    for path in sorted((ROOT / "data/megillah-index").glob("*.json"), key=lambda item: int(item.stem)):
        if not path.stem.isdigit():
            continue
        issue = int(path.stem)
        if issue == 98:
            continue
        record = json.loads(path.read_text())
        pages = record.get("pages") or []
        date = record.get("releaseDate")
        old_items = by_issue.get(issue, [])
        if issue in TOC:
            resolved = []
            for title, author, printed in TOC[issue]:
                if is_junk(title):
                    continue
                page = locate(title, pages, printed, TOC_PAGE[issue])
                resolved.append((title, author, page, printed))
            starts = sorted({item[2] for item in resolved})
            def covered(page_no: int) -> bool:
                for index, start in enumerate(starts):
                    end = starts[index + 1] if index + 1 < len(starts) else start + 1
                    if start <= page_no < end:
                        return True
                return False
            used_ids = set()
            for title, author, page, _printed in resolved:
                match = [item for item in old_items if item["page_start"] == page]
                if len(match) == 1 and sum(1 for item in resolved if item[2] == page) == 1:
                    article_id = match[0]["article_id"]
                    summary = match[0].get("summary") or ""
                    confidence = "high"
                else:
                    article_id = f"{issue}-p{page}-{slugify(title)}"
                    summary = ""
                    confidence = "high"
                if article_id in used_ids:
                    article_id = f"{article_id}-{page}"
                used_ids.add(article_id)
                articles.append(row(issue, title, author, page, match[0]["date"] if match else date, article_id, confidence, summary))
            titles = [item[0] for item in resolved]
            for item in old_items:
                if is_junk(item["title"]) or covered(item["page_start"]):
                    continue
                folded = fold(item["title"])
                if any(fold(title).startswith(folded[:22]) or folded.startswith(fold(title)[:22]) for title in titles if len(folded) > 12):
                    continue
                words = re.findall(r"[A-Za-z]{3,}", item["title"])
                if sum(1 for word in words if re.search(r"[aeiou]", word, re.I)) < 2:
                    continue
                articles.append(row(issue, item["title"], item.get("authors") or "", item["page_start"], item.get("date"), item["article_id"], item.get("confidence") or "medium", item.get("summary") or "", item.get("section") or ""))
            continue
        source = old_items
        if not source:
            source = []
            for item in record.get("articles") or []:
                source.append({
                    "article_id": item["id"],
                    "title": item.get("title") or "",
                    "authors": ", ".join(item.get("authors") or []),
                    "page_start": item.get("pageStart") or 1,
                    "date": item.get("issueDate") or date,
                    "summary": "",
                    "confidence": "medium",
                })
        for item in source:
            if is_junk(item["title"]):
                continue
            articles.append(row(issue, item["title"], item.get("authors") or "", item["page_start"], item.get("date") or date, item["article_id"], item.get("confidence") or "medium", item.get("summary") or "", item.get("section") or ""))
    # unique ids
    seen = set()
    unique = []
    for article in articles:
        article_id = article["article_id"]
        if article_id in seen:
            article_id = f"{article_id}-b"
            article["article_id"] = article_id
        seen.add(article_id)
        unique.append(article)
    unique.sort(key=lambda item: (item["issue"], item["page_start"], item["title"]))
    out = {"generatedAt": "2026-12-14T20:30:00.000Z", "articles": unique}
    (ROOT / "data/megillah-articles.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    from collections import Counter
    counts = Counter(item["section"] for item in unique)
    per = Counter(item["issue"] for item in unique)
    print("articles", len(unique), "issues", len(per))
    for key, value in sorted(counts.items()):
        print(f"{key} {value}")
    print("fewest")
    for issue, count in sorted(per.items(), key=lambda item: (item[1], item[0]))[:12]:
        print(f"  {issue} {count}")
    for issue in (44, 91, 97, 100, 101, 103, 104, 105, 106, 107):
        print(f"\n# {issue} ({per[issue]})")
        for item in unique:
            if item["issue"] == issue:
                who = f" — {item['authors']}" if item["authors"] else ""
                print(f"  p{item['page_start']} [{item['section']}] {item['title'][:80]}{who[:40]}")


if __name__ == "__main__":
    main()
