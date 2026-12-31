"""Every outfit by name: a function that dresses a body and returns a list of
pieces from the skin outwards. Civilians are in civil.py, the crews in gear_*.py."""
import civil
import gear
import gear_aid
import gear_crews
import gear_fire
import gear_police

OUTFITS = dict(civil.OUTFITS, officer=gear_police.officer, combat=gear_crews.combat, turnout=gear_fire.turnout, medic=gear_aid.medic)
HATS = dict(civil.HATS, cap=gear.service_cap, fieldcap=gear.field_cap, helmet=gear.helmet, fire=gear.fire_hat)
