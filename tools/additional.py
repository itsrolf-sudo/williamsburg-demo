from fetch import *
jobs=[(surface,['brick_wall_001',{'Diffuse':'2k','nor_gl':'2k','arm':'1k','Displacement':'1k'}]),(surface,['concrete_floor_01',{'Diffuse':'2k','nor_gl':'1k','arm':'1k'}]),(surface,['asphalt_02',{'Diffuse':'2k','arm':'1k'}]),(model,['water_manhole_cover']),(model,['metal_trash_can']),(model,['utility_box_02']),(model,['trashbag'])]
with concurrent.futures.ThreadPoolExecutor(5) as e:
 for f in [e.submit(f,*a) for f,a in jobs]:
  try:f.result()
  except Exception as x:print(x)
