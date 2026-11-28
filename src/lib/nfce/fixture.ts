/**
 * HTML DE TESTE no layout do portal SVRS, montado a partir da estrutura pública da página.
 * Estabelecimento, CNPJ e valores são FICTÍCIOS — usados apenas nos testes automatizados.
 */
export const FIXTURE_KEY = '43261100000000000191650010000123451000123458'

export const SVRS_FIXTURE_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div id="conteudo">
  <div class="txtCenter">
    <div id="u20" class="txtTopo">MERCADO EXEMPLO TESTE LTDA</div>
    <div class="text">
      CNPJ:
      00.000.000/0001-91
    </div>
    <div class="text">RUA DE TESTE, 100, , CENTRO, PORTO ALEGRE, RS</div>
  </div>
  <table id="tabResult" class="table table-striped">
    <tr id="Item + 1">
      <td valign="top"><span class="txtTit">ARROZ BRANCO T1 MARCA X 5KG</span><span class="RCod">(Código: 7890000000011 )</span><br>
        <span class="Rqtd"><strong>Qtde.:</strong>2</span><span class="RUN"><strong>UN: </strong>UN</span>
        <span class="RvlUnit"><strong>Vl. Unit.:</strong>&nbsp;24,90</span></td>
      <td align="right" valign="top" class="txtTit noWrap">Vl. Total<br><span class="valor">49,80</span></td>
    </tr>
    <tr id="Item + 2">
      <td valign="top"><span class="txtTit">QUEIJO MUSSARELA FATIADO</span><span class="RCod">(Código: 2000123 )</span><br>
        <span class="Rqtd"><strong>Qtde.:</strong>0,344</span><span class="RUN"><strong>UN: </strong>KG</span>
        <span class="RvlUnit"><strong>Vl. Unit.:</strong>&nbsp;44,9</span></td>
      <td align="right" valign="top" class="txtTit noWrap">Vl. Total<br><span class="valor">15,45</span></td>
    </tr>
    <tr id="Item + 3">
      <td valign="top"><span class="txtTit">DETERGENTE LIQ NEUTRO 500ML</span><span class="RCod">(Código: 7890000000028 )</span><br>
        <span class="Rqtd"><strong>Qtde.:</strong>3</span><span class="RUN"><strong>UN: </strong>UN</span>
        <span class="RvlUnit"><strong>Vl. Unit.:</strong>&nbsp;2,79</span></td>
      <td align="right" valign="top" class="txtTit noWrap">Vl. Total<br><span class="valor">8,37</span></td>
    </tr>
  </table>
  <div id="totalNota" class="txtRight">
    <div id="linhaTotal"><label>Qtd. total de itens:</label><span class="totalNumb">3</span></div>
    <div id="linhaTotal"><label>Valor total R$:</label><span class="totalNumb">73,62</span></div>
    <div id="linhaTotal"><label>Descontos R$:</label><span class="totalNumb">3,62</span></div>
    <div id="linhaTotal" class="linhaShade"><label>Valor a pagar R$:</label><span class="totalNumb txtMax">70,00</span></div>
    <div id="linhaTotal"><label>Forma de pagamento:</label><span class="totalNumb txtTitR">Valor pago R$:</span></div>
    <div id="linhaTotal"><label class="tx">Cartão de Débito</label><span class="totalNumb">70,00</span></div>
  </div>
</div>
<div id="infos" class="txtCenter">
  <div data-role="collapsible"><h4>Informações gerais da Nota</h4>
    <ul data-role="listview"><li><strong>Número: </strong>12345<strong> Série: </strong>1<strong> Emissão: </strong>03/11/2026 17:40:38 - Via Consumidor</li></ul>
  </div>
  <div data-role="collapsible"><h4>Chave de acesso</h4>
    <ul data-role="listview"><li><span class="chave">4326 1100 0000 0000 0191 6500 1000 0123 4510 0012 3458</span></li></ul>
  </div>
</div>
</body></html>`
