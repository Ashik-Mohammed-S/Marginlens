select sku, name as product
from read_json_auto('../data.json', columns={'sku':'VARCHAR','name':'VARCHAR'})
