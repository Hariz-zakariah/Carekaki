"""Scheme amounts and thresholds.

!!! VERIFY WITH AIC BEFORE THE DEMO !!!
Every number below must be checked on the official pages (aic.sg, supportgowhere.gov.sg)
by Member C. Write the date you checked next to each one.
"""

SCHEMES = {
    "hcg": {
        "name": "Home Caregiving Grant (HCG)",
        "amount_text": "Up to S$600 a month (from April 2026)",   # VERIFY - checked: ____
        "min_adl_help": 3,                                         # VERIFY
        "max_income_per_person": 3600,                             # VERIFY
        "citizenship": ["SC", "PR"],                               # VERIFY
        "next_steps": "Ask the doctor or a care provider for a Functional Assessment Report (FAR) "
                      "showing help needed with 3 or more daily activities. Then apply online on "
                      "the AIC website. Payments go into a bank account each month.",
        "link": "https://www.aic.sg/financial-assistance/",  # VERIFY exact page
    },
    "ctg": {
        "name": "Caregivers Training Grant (CTG)",
        "amount_text": "S$200 a year for approved caregiver training courses",  # VERIFY
        "min_age": 65,                                                         # VERIFY
        "next_steps": "Choose an approved caregiver course (for example on dementia care or safe "
                      "transfers). The course provider applies the grant when you register.",
        "link": "https://www.aic.sg/financial-assistance/",  # VERIFY exact page
    },
    "smf": {
        "name": "Seniors' Mobility and Enabling Fund (SMF)",
        "amount_text": "Subsidies for mobility aids and home healthcare items",  # VERIFY
        "min_age": 60,                                                          # VERIFY
        "max_income_per_person": 2300,                                          # VERIFY
        "citizenship": ["SC"],                                                  # VERIFY
        "next_steps": "Ask a therapist, polyclinic or hospital to assess what aids are needed "
                      "(for example a wheelchair or shower chair). They submit the application.",
        "link": "https://www.aic.sg/financial-assistance/",  # VERIFY exact page
    },
    "mdw_levy": {
        "name": "Migrant Domestic Worker (MDW) Levy Concession",
        "amount_text": "Lower monthly levy if you hire a helper to care for her",  # VERIFY
        "min_adl_help": 1,                                                        # VERIFY
        "citizenship": ["SC"],                                                    # VERIFY
        "next_steps": "Get a Functional Assessment Report, then apply through AIC before or "
                      "after hiring a helper.",
        "link": "https://www.aic.sg/financial-assistance/",
    },
}
